import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";

export async function GET(request: Request, { params }: { params: Promise<{ programId: string }> }) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { programId } = await params;
  const { data, error } = await getAdminClient().from("external_participants")
    .select("id, full_name, email, registration_verified, attendance_day_1, attendance_day_2, attendance_day_3, assignment_day_1, assignment_day_2, assignment_day_3, day_3_feedback_completed, eligibility_status, eligibility_notes")
    .eq("program_id", programId).order("full_name");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
