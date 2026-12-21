import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import type { PublicVerificationResult, Certificate } from "@/lib/certificates/types";

const TOKEN_FORMAT = /^[0-9a-f]{32}$/;

export async function lookupCertificate(
  token: string,
  byNumber = false
): Promise<PublicVerificationResult> {
  if (!byNumber && !TOKEN_FORMAT.test(token)) return { valid: false };

  const admin = getAdminClient();

  const { data: certificate, error } = await admin
    .from("certificates")
    .select(
      "certificate_number, status, issued_at, student_id, cohort_id, certificate_type_id, certificate_snapshot"
    )
    .eq(byNumber ? "certificate_number" : "verification_token", token)
    .maybeSingle<
      Pick<
        Certificate,
        | "certificate_number"
        | "status"
        | "issued_at"
        | "student_id"
        | "cohort_id"
        | "certificate_type_id"
      >
    >();

  if (error) throw new Error("Certificate lookup unavailable.");
  if (!certificate) return { valid: false };

  const snapshot = (certificate as typeof certificate & { certificate_snapshot?: Record<string, unknown> | null }).certificate_snapshot;
  if (snapshot) return {
    valid: true,
    certificateNumber: certificate.certificate_number,
    recipientName: typeof snapshot.recipientName === "string" ? snapshot.recipientName : "",
    certificateType: typeof snapshot.certificateTypeName === "string" ? snapshot.certificateTypeName : "",
    cohortName: typeof snapshot.programName === "string" ? snapshot.programName : "",
    issuedAt: typeof snapshot.issueDate === "string" ? snapshot.issueDate : certificate.issued_at,
    status: certificate.status,
  };

  if (!certificate.student_id || !certificate.cohort_id) return { valid: false };

  const [{ data: student }, { data: cohort }, { data: certType }] =
    await Promise.all([
      admin
        .from("students")
        .select("full_name")
        .eq("id", certificate.student_id)
        .single(),
      admin
        .from("cohorts")
        .select("name")
        .eq("id", certificate.cohort_id)
        .single(),
      admin
        .from("certificate_types")
        .select("name")
        .eq("id", certificate.certificate_type_id)
        .single(),
    ]);

  return {
    valid: true,
    certificateNumber: certificate.certificate_number,
    recipientName: student?.full_name ?? "",
    certificateType: certType?.name ?? "",
    cohortName: cohort?.name ?? "",
    issuedAt: certificate.issued_at,
    status: certificate.status,
  };
}

