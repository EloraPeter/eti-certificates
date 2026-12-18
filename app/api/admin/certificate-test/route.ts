import { createHash, randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";
import { generateCertificatePdf } from "@/lib/certificates/pdf/generate";
import { escapeHtml, sendResendEmail, siteUrl } from "@/lib/certificates/email";

const TEST_RECIPIENT = "florenceonyi09@gmail.com";

export async function GET(request: Request) {
  if (!(await verifyAdminRequest(request))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const programId = new URL(request.url).searchParams.get("programId");
  if (!programId) return NextResponse.json({ error: "Programme is required." }, { status: 400 });
  const { data, error } = await getAdminClient().from("certificate_email_test_runs").select("id, sent_at, approved_at, approved_by").eq("program_id", programId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const adminUser = await verifyAdminRequest(request);
  if (!adminUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => null);
  const programId = typeof body?.programId === "string" ? body.programId : "";
  const certificateTypeId = typeof body?.certificateTypeId === "string" ? body.certificateTypeId : "";
  if (!programId || !certificateTypeId) return NextResponse.json({ error: "Programme and certificate type are required." }, { status: 400 });
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    return NextResponse.json({ error: "Configure RESEND_API_KEY and the verified RESEND_FROM_EMAIL before creating the test run." }, { status: 503 });
  }
  const db = getAdminClient();
  const { data: previous } = await db.from("certificate_email_test_runs").select("id, sent_at").eq("program_id", programId).maybeSingle();
  if (previous) return NextResponse.json({ error: previous.sent_at ? "The one authorized test email has already been sent." : "A test attempt already exists but was not recorded as sent. Check Resend delivery status before retrying." }, { status: 409 });
  const [{ data: program }, { data: type }] = await Promise.all([
    db.from("certificate_programs").select("name").eq("id", programId).eq("is_active", true).maybeSingle(),
    db.from("certificate_types").select("name, template_path").eq("id", certificateTypeId).eq("is_active", true).maybeSingle(),
  ]);
  if (!program || !type) return NextResponse.json({ error: "Programme or certificate type not found." }, { status: 404 });

  const runId = randomUUID();
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const downloadPage = siteUrl(`/test-claim/${token}`);
  const pdf = await generateCertificatePdf({
    recipientName: "Florence “Elora” Ofuokwu", certificateTypeName: type.name,
    cohortName: program.name, certificateNumber: "ETI-CERT-TEST", issuedAt: new Date().toISOString(),
    verificationToken: token, verificationUrl: downloadPage, templatePath: type.template_path,
  });
  const pdfPath = `test-previews/${runId}.pdf`;
  const { error: uploadError } = await db.storage.from("certificates").upload(pdfPath, pdf, { contentType: "application/pdf", upsert: false });
  if (uploadError) return NextResponse.json({ error: "Test PDF upload failed." }, { status: 500 });
  const { error: insertError } = await db.from("certificate_email_test_runs").insert({
    id: runId, program_id: programId, recipient_email: TEST_RECIPIENT, token_hash: tokenHash,
    preview_pdf_path: pdfPath, expires_at: expiresAt,
  });
  if (insertError) return NextResponse.json({ error: insertError.code === "23505" ? "A test run already exists for this programme. Check its status before retrying." : insertError.message }, { status: insertError.code === "23505" ? 409 : 500 });
  try {
    const { id } = await sendResendEmail({
      to: TEST_RECIPIENT, subject: "ETI certificate test — please review",
      text: `This is the approved ETI certificate test. Open the secure link to view and download the sample certificate: ${downloadPage}`,
      html: `<p>This is the approved ETI certificate test.</p><p><a href="${escapeHtml(downloadPage)}">View and download the sample certificate</a></p><p>This sample is not an issued credential.</p>`,
    });
    await db.from("certificate_email_test_runs").update({ sent_at: new Date().toISOString(), provider_message_id: id }).eq("id", runId);
    return NextResponse.json({ runId, sentTo: TEST_RECIPIENT, status: "sent", message: "Review this test email and certificate before approving bulk sends." }, { status: 201 });
  } catch (error) {
    await db.from("certificate_email_test_runs").update({ delivery_error_code: (error as Error).name ?? "send_failed" }).eq("id", runId);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Test email failed." }, { status: 502 });
  }
}
