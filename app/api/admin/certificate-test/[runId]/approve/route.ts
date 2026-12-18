import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";

export async function POST(request: Request, { params }: { params: Promise<{ runId: string }> }) {
  const adminUser = await verifyAdminRequest(request);
  if (!adminUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { runId } = await params;
  const db = getAdminClient();
  const { data: run } = await db.from("certificate_email_test_runs").select("id, sent_at, approved_at").eq("id", runId).maybeSingle();
  if (!run || !run.sent_at) return NextResponse.json({ error: "A successfully sent test must be reviewed first." }, { status: 409 });
  const { data, error } = await db.from("certificate_email_test_runs").update({ approved_at: new Date().toISOString(), approved_by: adminUser.email }).eq("id", runId).is("approved_at", null).select("id, approved_at, approved_by").maybeSingle();
  if (error || !data) return NextResponse.json({ error: "Test approval already exists or could not be saved." }, { status: 409 });
  return NextResponse.json({ ...data, bulkSendUnlocked: true });
}
