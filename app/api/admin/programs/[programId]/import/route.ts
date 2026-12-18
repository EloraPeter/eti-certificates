import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";
import { parseCsv, yes } from "@/lib/certificates/csv";

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const aliases: Record<string, string[]> = {
  name: ["full name", "name"], email: ["email address", "email"], registered: ["registered", "registration"],
  d1: ["day 1 attendance", "day1 attendance"], d2: ["day 2 attendance", "day2 attendance"], d3: ["day 3 attendance", "day3 attendance"],
  a1: ["day 1 assignment", "day1 assignment"], a2: ["day 2 assignment", "day2 assignment"], a3: ["day 3 assignment", "day3 assignment"],
  feedback: ["day 3 feedback", "day 3 feedback form", "day 3 feedback completed"],
};

export async function POST(request: Request, { params }: { params: Promise<{ programId: string }> }) {
  const adminUser = await verifyAdminRequest(request);
  if (!adminUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".csv") || file.size > 5_000_000) {
    return NextResponse.json({ error: "Upload a CSV file up to 5 MB (exported from Excel or Google Sheets)." }, { status: 400 });
  }
  const text = await file.text();
  const matrix = parseCsv(text);
  if (matrix.length < 2) return NextResponse.json({ error: "The CSV has no data rows." }, { status: 400 });
  const headers = (matrix[0] ?? []).map(norm);
  const index = (key: string) => headers.findIndex((h) => aliases[key]?.includes(h) ?? false);
  const required = ["name", "email", "registered", "d1", "d2", "d3", "a1", "a2", "a3"];
  const missing = required.filter((key) => index(key) < 0);
  if (missing.length) return NextResponse.json({ error: `Missing required columns: ${missing.join(", ")}.` }, { status: 400 });

  const { programId } = await params;
  const db = getAdminClient();
  const { data: program, error: programError } = await db.from("certificate_programs").select("id").eq("id", programId).maybeSingle();
  if (programError || !program) return NextResponse.json({ error: "Programme not found." }, { status: 404 });

  const seen = new Set<string>();
  const records: Record<string, unknown>[] = [];
  const rowErrors: { row: number; message: string }[] = [];
  for (const [i, cells] of matrix.slice(1).entries()) {
    const get = (key: string) => cells[index(key)] ?? "";
    const fullName = get("name").trim();
    const email = get("email").trim().toLowerCase();
    const rowNo = i + 2;
    if (!fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { rowErrors.push({ row: rowNo, message: "Missing name or invalid email." }); continue; }
    if (seen.has(email)) { rowErrors.push({ row: rowNo, message: "Duplicate email in this file." }); continue; }
    seen.add(email);
    records.push({
      program_id: programId, full_name: fullName, email,
      registration_verified: yes(get("registered")),
      attendance_day_1: yes(get("d1")), attendance_day_2: yes(get("d2")), attendance_day_3: yes(get("d3")),
      assignment_day_1: yes(get("a1")), assignment_day_2: yes(get("a2")), assignment_day_3: yes(get("a3")),
      day_3_feedback_completed: index("feedback") >= 0 ? yes(get("feedback")) : null,
      eligibility_status: "needs_review",
    });
  }
  if (!records.length) return NextResponse.json({ error: "No valid participant rows found.", rowErrors }, { status: 400 });

  const sha = createHash("sha256").update(text).digest("hex");
  const { data: batch, error: batchError } = await db.from("external_import_batches").insert({
    program_id: programId, imported_by: adminUser.email, source_filename: file.name,
    source_sha256: sha, rows_total: matrix.length - 1, rows_valid: records.length,
    rows_invalid: rowErrors.length, rows_duplicate: rowErrors.filter((e) => e.message.startsWith("Duplicate")).length,
  }).select("id").single();
  if (batchError || !batch) return NextResponse.json({ error: batchError?.message ?? "Import batch could not be created." }, { status: 500 });
  const { error: upsertError } = await db.from("external_participants").upsert(
    records.map((r) => ({ ...r, import_batch_id: batch.id })),
    { onConflict: "program_id,email_normalized" }
  );
  if (upsertError) {
    await db.from("external_import_batches").update({ status: "failed" }).eq("id", batch.id);
    return NextResponse.json({ error: upsertError.message }, { status: 500 });
  }
  await db.from("external_import_batches").update({ status: "committed", committed_at: new Date().toISOString() }).eq("id", batch.id);
  return NextResponse.json({ batchId: batch.id, imported: records.length, rowErrors, eligibility: "All imports remain needs_review until an admin reviews the evidence." }, { status: 201 });
}
