import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ programId: string; participantId: string }> }) {
  const admin = await verifyAdminRequest(request);
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const name = typeof body?.displayName === "string" ? body.displayName.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 120) return NextResponse.json({ error: "Enter a display name between 2 and 120 characters." }, { status: 400 });
  const { programId, participantId } = await params;
  const db = getAdminClient();
  const { data: person } = await db.from("external_participants").select("id").eq("id", participantId).eq("program_id", programId).maybeSingle();
  if (!person) return NextResponse.json({ error: "Participant not found." }, { status: 404 });
  const { data: certificate } = await db.from("certificates").select("id").eq("external_participant_id", participantId).limit(1).maybeSingle();
  if (certificate) return NextResponse.json({ error: "A certificate already exists. Its recorded name cannot be edited here." }, { status: 409 });
  const { error } = await db.from("external_participants").update({
    certificate_display_name: name, display_name_reviewed_by: admin.email,
    display_name_reviewed_at: new Date().toISOString(),
  }).eq("id", participantId).eq("program_id", programId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ displayName: name });
}
