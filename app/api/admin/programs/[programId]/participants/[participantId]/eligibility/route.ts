import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";

const CHECKS = ["registration_verified", "attendance_day_1", "attendance_day_2", "attendance_day_3", "assignment_day_1", "assignment_day_2", "assignment_day_3", "day_3_feedback_completed"] as const;

export async function POST(request: Request, { params }: { params: Promise<{ programId: string; participantId: string }> }) {
  const adminUser = await verifyAdminRequest(request);
  if (!adminUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const status = body?.status;
  if (status !== "eligible" && status !== "ineligible" && status !== "needs_review") return NextResponse.json({ error: "Invalid eligibility status." }, { status: 400 });
  const { programId, participantId } = await params;
  const db = getAdminClient();
  const { data: person, error } = await db.from("external_participants").select("*").eq("id", participantId).eq("program_id", programId).maybeSingle();
  if (error || !person) return NextResponse.json({ error: "Participant not found." }, { status: 404 });
  if (status === "eligible" && !CHECKS.every((key) => person[key] === true)) {
    const missing = CHECKS.filter((key) => person[key] !== true);
    return NextResponse.json({ error: "All eligibility evidence is required.", missing }, { status: 409 });
  }
  const { data: updated, error: updateError } = await db.from("external_participants").update({
    eligibility_status: status, eligibility_reviewed_by: adminUser.email,
    eligibility_reviewed_at: new Date().toISOString(),
  }).eq("id", participantId).select("id, eligibility_status, eligibility_reviewed_by, eligibility_reviewed_at").single();
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
  return NextResponse.json(updated);
}
