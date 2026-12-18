import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { verifyAdminRequest } from "@/lib/supabase/verifyAdmin";
import { generateCertificatePdf } from "@/lib/certificates/pdf/generate";
import { logAuditEvent } from "@/lib/certificates/audit";

type Participant = { id: string; full_name: string; certificate_display_name: string | null; email: string; eligibility_status: string };
type CertificateRow = {
  id: string; certificate_number: string; verification_token: string; issued_at: string;
  pdf_path: string | null; status: string; certificate_snapshot: Record<string, unknown> | null;
};

export async function POST(request: Request, { params }: { params: Promise<{ programId: string }> }) {
  const adminUser = await verifyAdminRequest(request);
  if (!adminUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { programId } = await params;
  const body = await request.json().catch(() => null);
  const certificateTypeId = typeof body?.certificateTypeId === "string" ? body.certificateTypeId : "";
  const participantIds = Array.isArray(body?.participantIds) ? body.participantIds.filter((x: unknown) => typeof x === "string").slice(0, 100) as string[] : [];
  if (!certificateTypeId || participantIds.length === 0) return NextResponse.json({ error: "Choose eligible participants and a certificate type." }, { status: 400 });

  const db = getAdminClient();
  const [{ data: program }, { data: certType }, { data: participants, error: participantError }] = await Promise.all([
    db.from("certificate_programs").select("id, name, instructor_name, instructor_signature_path, include_instructor_signature").eq("id", programId).eq("is_active", true).maybeSingle(),
    db.from("certificate_types").select("id, name, template_path, template_version").eq("id", certificateTypeId).eq("is_active", true).maybeSingle(),
    db.from("external_participants").select("id, full_name, certificate_display_name, email, eligibility_status").eq("program_id", programId).in("id", participantIds),
  ]);
  if (!program || !certType) return NextResponse.json({ error: "Programme or certificate type not found." }, { status: 404 });
  if (participantError || !participants) return NextResponse.json({ error: "Could not read participants." }, { status: 500 });
  const ineligible = (participants as Participant[]).filter((p) => p.eligibility_status !== "eligible");
  if (ineligible.length || participants.length !== participantIds.length) return NextResponse.json({ error: "Every selected participant must be reviewed as eligible.", ineligible: ineligible.map((p) => p.id) }, { status: 409 });
  const unreviewedNames = (participants as Participant[]).filter((p) => !p.certificate_display_name);
  if (unreviewedNames.length) return NextResponse.json({ error: "Confirm every certificate display name before issuance.", participants: unreviewedNames.map((p) => p.id) }, { status: 409 });

  const issued: { participantId: string; certificateNumber: string; state: string }[] = [];
  for (const participant of participants as Participant[]) {
    const displayName = participant.certificate_display_name!;
    const { data: existing } = await db.from("certificates").select("id, certificate_number, verification_token, issued_at, pdf_path, status, certificate_snapshot").eq("external_participant_id", participant.id).eq("certificate_type_id", certType.id).maybeSingle<CertificateRow>();
    let cert = existing;
    if (!cert) {
      let lastError: unknown;
      {
        const { data, error } = await db.from("certificates").insert({
          certification_request_id: null, student_id: null, cohort_id: null,
          program_id: programId, external_participant_id: participant.id,
          certificate_type_id: certType.id, issued_by: adminUser.email,
          certificate_snapshot: { recipientName: displayName, recipientEmail: participant.email, programName: program.name, certificateTypeName: certType.name, templatePath: certType.template_path, templateVersion: certType.template_version, instructorName: program.instructor_name, includeInstructorSignature: program.include_instructor_signature },
        }).select("id, certificate_number, verification_token, issued_at, pdf_path, status, certificate_snapshot").single<CertificateRow>();
        if (!error && data) cert = data;
        else {
          lastError = error;
          if ((error as { code?: string } | null)?.code === "23505") {
            const { data: raced } = await db.from("certificates").select("id, certificate_number, verification_token, issued_at, pdf_path, status, certificate_snapshot").eq("external_participant_id", participant.id).eq("certificate_type_id", certType.id).maybeSingle<CertificateRow>();
            if (raced) cert = raced;
          }
        }
      }
      if (!cert) return NextResponse.json({ error: typeof (lastError as { message?: unknown } | null)?.message === "string" ? (lastError as { message: string }).message : "Certificate issuance failed." }, { status: 500 });
    }
    if (cert.status !== "issued") { issued.push({ participantId: participant.id, certificateNumber: cert.certificate_number, state: "revoked" }); continue; }
    if (!cert.pdf_path) {
      const snapshot = cert.certificate_snapshot ?? {};
      const pdf = await generateCertificatePdf({
        recipientName: displayName, certificateTypeName: certType.name,
        cohortName: program.name, certificateNumber: cert.certificate_number,
        issuedAt: cert.issued_at, verificationToken: cert.verification_token,
        templatePath: certType.template_path,
        instructorName: program.instructor_name,
        instructorSignaturePath: program.instructor_signature_path,
        includeInstructorSignature: program.include_instructor_signature,
      });
      const pdfPath = `${cert.certificate_number}.pdf`;
      const { error: storageError } = await db.storage.from("certificates").upload(pdfPath, pdf, { contentType: "application/pdf", upsert: true });
      if (storageError) return NextResponse.json({ error: "PDF storage failed. Retry issuance; the certificate record is preserved." }, { status: 500 });
      const finalSnapshot = { ...snapshot, recipientName: displayName, recipientEmail: participant.email, programName: program.name, certificateTypeName: certType.name, issueDate: cert.issued_at, certificateNumber: cert.certificate_number, templatePath: certType.template_path, templateVersion: certType.template_version, instructorName: program.instructor_name, includeInstructorSignature: program.include_instructor_signature };
      const { error: updateError } = await db.from("certificates").update({ pdf_path: pdfPath, certificate_snapshot: finalSnapshot }).eq("id", cert.id);
      if (updateError) return NextResponse.json({ error: "Certificate created but final record update failed; retry issuance." }, { status: 500 });
      await logAuditEvent({ certificateId: cert.id, actorType: "admin", actorEmail: adminUser.email, eventType: "certificate_issued", metadata: { certificateNumber: cert.certificate_number, programId, externalParticipantId: participant.id } });
    }
    issued.push({ participantId: participant.id, certificateNumber: cert.certificate_number, state: "issued" });
  }
  return NextResponse.json({ issued, emailSent: false, note: "Issuance does not send email. Email claims require the separately reviewed test-send gate." }, { status: 201 });
}
