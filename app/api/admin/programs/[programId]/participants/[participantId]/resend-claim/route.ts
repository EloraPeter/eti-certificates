import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";
import { escapeHtml, sendResendEmail, siteUrl } from "@/lib/certificates/email";

export async function POST(request: Request, { params }: { params: Promise<{ programId: string; participantId: string }> }) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { programId, participantId } = await params;
  const db = getAdminClient();
  const { data: latestTest } = await db.from("certificate_email_test_runs").select("id, approved_at").eq("program_id", programId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!latestTest?.approved_at) return NextResponse.json({ error: "Approve the latest test certificate before sending claims." }, { status: 409 });
  const [{ data: person }, { data: program }] = await Promise.all([
    db.from("external_participants").select("id, full_name, email, eligibility_status").eq("id", participantId).eq("program_id", programId).maybeSingle(),
    db.from("certificate_programs").select("name").eq("id", programId).maybeSingle(),
  ]);
  if (!person || !program || person.eligibility_status !== "eligible") return NextResponse.json({ error: "Eligible participant not found." }, { status: 404 });
  const { data: certificate } = await db.from("certificates").select("id, status").eq("program_id", programId).eq("external_participant_id", participantId).maybeSingle();
  if (!certificate || certificate.status !== "issued") return NextResponse.json({ error: "An active issued certificate is required." }, { status: 409 });
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: claim, error } = await db.from("certificate_claims").insert({ certificate_id: certificate.id, recipient_email: person.email, token_hash: tokenHash, expires_at: expiresAt }).select("id").single();
  if (error || !claim) return NextResponse.json({ error: "Could not create a new claim link." }, { status: 500 });
  const link = siteUrl(`/claim/${token}`);
  try {
    const { id } = await sendResendEmail({ to: person.email, subject: "Your ETI certificate download link", text: `Hello ${person.full_name}, use this new one-time link to download your certificate for ${program.name}: ${link}. It expires in seven days.`, html: `<p>Hello ${escapeHtml(person.full_name)},</p><p>Use this new one-time link to download your certificate for ${escapeHtml(program.name)}:</p><p><a href="${escapeHtml(link)}">Download certificate</a></p><p>It expires in seven days.</p>` });
    const { error: markSentError } = await db.from("certificate_claims").update({ delivery_status: "sent", provider_message_id: id }).eq("id", claim.id);
    if (markSentError) return NextResponse.json({ error: "The email provider accepted the new email, but its delivery record could not be saved. Keep the previous link until this is reviewed." }, { status: 500 });
    const { error: invalidateError } = await db.from("certificate_claims").update({ invalidated_at: new Date().toISOString() }).eq("certificate_id", certificate.id).neq("id", claim.id).is("invalidated_at", null);
    return NextResponse.json({ sent: true, previousLinksInvalidated: !invalidateError, warning: invalidateError ? "The email was sent, but older links still need invalidation." : undefined });
  } catch {
    await db.from("certificate_claims").update({ delivery_status: "failed", delivery_error_code: "resend_delivery_failed" }).eq("id", claim.id);
    return NextResponse.json({ error: "The resend failed. The previous link remains valid; retry to send a new one." }, { status: 502 });
  }
}
