import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/i.test(token)) return NextResponse.json({ error: "Invalid or expired test link." }, { status: 404 });
  const hash = createHash("sha256").update(token.toLowerCase()).digest("hex");
  const db = getAdminClient();
  const { data: run } = await db.from("certificate_email_test_runs").select("id, preview_pdf_path, expires_at, sent_at, consumed_at").eq("token_hash", hash).maybeSingle();
  if (!run || !run.sent_at || run.consumed_at || new Date(run.expires_at).getTime() < Date.now()) return NextResponse.json({ error: "This test link is invalid, expired, or already used." }, { status: 410 });
  const { data: file, error: fileError } = await db.storage.from("certificates").download(run.preview_pdf_path);
  if (fileError || !file) return NextResponse.json({ error: "Test certificate file is unavailable." }, { status: 404 });
  const consumedAt = new Date().toISOString();

  const { data: claimed, error: consumeError } = await db
    .from("certificate_email_test_runs")
    .update({ consumed_at: consumedAt })
    .eq("id", run.id)
    .not("sent_at", "is", null)
    .is("consumed_at", null)
    .gt("expires_at", consumedAt)
    .select("id")
    .maybeSingle();

  if (consumeError || !claimed) {
    return NextResponse.json(
      { error: "This test link is invalid, expired, or already used." },
      { status: 410 }
    );
  }
  return new NextResponse(new Uint8Array(await file.arrayBuffer()), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="ETI-certificate-test.pdf"', "Cache-Control": "no-store" } });
}
