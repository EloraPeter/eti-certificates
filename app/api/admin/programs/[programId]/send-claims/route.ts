import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";
import { escapeHtml, sendResendEmail, siteUrl } from "@/lib/certificates/email";

export async function POST(request: Request, { params }: { params: Promise<{ programId: string }> }) {
  const adminUser = await verifyAdminRequest(request);
  if (!adminUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { programId } = await params;
  const body = await request.json().catch(() => null);
  const daily = Number(body?.availableDailyQuota);
  const monthly = Number(body?.availableMonthlyQuota);
  if (!Number.isInteger(daily) || !Number.isInteger(monthly) || daily < 0 || monthly < 0) {
    return NextResponse.json({ error: "Enter valid daily and monthly remaining amounts." }, { status: 400 });
  }
  const db = getAdminClient();
  const { data: latestTest } = await db.from("certificate_email_test_runs").select("id, approved_at").eq("program_id", programId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!latestTest?.approved_at) return NextResponse.json({ error: "Review and approve the latest test certificate before bulk sending." }, { status: 409 });
  const { data: program } = await db.from("certificate_programs").select("name").eq("id", programId).maybeSingle();
  const { data: eligible, error: eligibleError } = await db.from("external_participants").select("id, full_name, email").eq("program_id", programId).eq("eligibility_status", "eligible");
  if (eligibleError || !program || !eligible) return NextResponse.json({ error: "Could not load eligible recipients." }, { status: 500 });
  if (!eligible.length) return NextResponse.json({ error: "There are no eligible participants to send." }, { status: 409 });
  const { data: issued, error: certError } = await db.from("certificates").select("id, external_participant_id").eq("program_id", programId).eq("status", "issued").not("pdf_path", "is", null);
  if (certError || !issued) return NextResponse.json({ error: "Could not load issued certificates." }, { status: 500 });
  const issuedByParticipant = new Map(issued.map((c) => [c.external_participant_id, c.id]));
  const candidates = eligible.flatMap((p) => issuedByParticipant.has(p.id) ? [{ p, certificateId: issuedByParticipant.get(p.id)! }] : []);
  if (!candidates.length) return NextResponse.json({ error: "Issue certificates before sending claims." }, { status: 409 });
  const certificateIds = candidates.map((c) => c.certificateId);
  const { data: priorClaims, error: priorClaimsError } = await db
    .from("certificate_claims")
    .select("certificate_id, delivery_status")
    .in("certificate_id", certificateIds);

  if (priorClaimsError || !priorClaims) {
    console.error("Failed to load previous certificate deliveries", priorClaimsError);
    return NextResponse.json(
      { error: "Could not verify previous delivery history. No emails were sent." },
      { status: 500 }
    );
  }
  const alreadySent = new Set((priorClaims ?? []).filter((c) => c.delivery_status === "sent").map((c) => c.certificate_id));
  const pending = new Set((priorClaims ?? []).filter((c) => c.delivery_status === "pending").map((c) => c.certificate_id));
  const recipients = candidates.filter((c) => !alreadySent.has(c.certificateId) && !pending.has(c.certificateId));
  if (!recipients.length) return NextResponse.json({ sent: 0, skippedAlreadySent: alreadySent.size, pendingReview: pending.size, message: "No new recipients are ready. Pending deliveries require review; successful recipients are skipped." });
  if (recipients.length > 100) return NextResponse.json({ error: "More than 100 recipients are queued. Send up to 100 per day to stay within the Free plan daily limit.", recipients: recipients.length }, { status: 409 });
  if (daily < recipients.length || monthly < recipients.length) return NextResponse.json({ error: `Resend shows less available quota than required (${recipients.length} emails). No email was sent.`, recipients: recipients.length }, { status: 409 });

  const results: { email: string; status: "sent" | "failed" | "sent_unrecorded"; messageId?: string }[] = [];
  for (const item of recipients) {
    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data: claim, error: claimError } = await db.from("certificate_claims").insert({ certificate_id: item.certificateId, recipient_email: item.p.email, token_hash: tokenHash, expires_at: expiresAt }).select("id").single();
    if (claimError || !claim) { results.push({ email: item.p.email, status: "failed" }); continue; }
    const link = siteUrl(`/claim/${token}`);
    let messageId: string;

    try {
      const response = await sendResendEmail({
        to: item.p.email,
        subject: "Your ETI certificate is ready",
        text: `Hello ${item.p.full_name}, your ${program.name} certificate is ready. Download it securely here: ${link} This link expires in seven days.`,
        html: `<p>Hello ${escapeHtml(item.p.full_name)},</p><p>Your certificate for <strong>${escapeHtml(program.name)}</strong> is ready.</p><p><a href="${escapeHtml(link)}">Download your certificate</a></p><p>This one-time link expires in seven days.</p>`,
      });

      messageId = response.id;
    } catch (error) {
      console.error("Certificate email sending failed", {
        claimId: claim.id,
        email: item.p.email,
        error,
      });

      try {
        const { error: failureUpdateError } = await db
          .from("certificate_claims")
          .update({
            delivery_status: "failed",
            delivery_error_code: "resend_delivery_failed",
          })
          .eq("id", claim.id);

        if (failureUpdateError) {
          console.error("Failed to record certificate email failure", {
            claimId: claim.id,
            error: failureUpdateError,
          });
        }
      } catch (recordError) {
        console.error("Failed to record certificate email failure", {
          claimId: claim.id,
          error: recordError,
        });
      }

      results.push({ email: item.p.email, status: "failed" });
      await new Promise((resolve) => setTimeout(resolve, 250));
      continue;
    }

    // Resend accepted the email. Database errors must NOT turn this into "failed".
    try {
      const { data: updatedClaim, error: updateError } = await db
        .from("certificate_claims")
        .update({
          delivery_status: "sent",
          provider_message_id: messageId,
        })
        .eq("id", claim.id)
        .select("id")
        .maybeSingle();

      if (updateError || !updatedClaim) {
        throw updateError ?? new Error("Claim delivery update affected zero rows.");
      }

      results.push({
        email: item.p.email,
        status: "sent",
        messageId,
      });
    } catch (error) {
      console.error("Certificate email accepted but delivery state could not be recorded", {
        claimId: claim.id,
        messageId,
        error,
      });

      results.push({
        email: item.p.email,
        status: "sent_unrecorded",
        messageId,
      });
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return NextResponse.json({ sent: results.filter((r) => r.status === "sent").length, failed: results.filter((r) => r.status === "failed").length, deliveryStateDiscrepancies: results.filter((r) => r.status === "sent_unrecorded").length, skippedAlreadySent: alreadySent.size, pendingReview: pending.size, results, sentBy: adminUser.email });
}
