import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import {
  isRateLimited,
  getClientIdentifier,
} from "@/lib/rateLimit/tokenBucket";
import type {
  PublicVerificationResult,
  Certificate,
} from "@/lib/certificates/types";

const TOKEN_FORMAT = /^[0-9a-f]{32}$/;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const identifier = getClientIdentifier(request);

  if (isRateLimited(identifier)) {
    return NextResponse.json(
      { valid: false } satisfies PublicVerificationResult,
      { status: 429 }
    );
  }

  const { token: rawToken } = await params;
  const token = rawToken?.toLowerCase();

  if (!token || !TOKEN_FORMAT.test(token)) {
    return NextResponse.json(
      { valid: false } satisfies PublicVerificationResult,
      { status: 400 }
    );
  }

  const admin = getAdminClient();

  const { data: certificate } = await admin
    .from("certificates")
    .select(
      "id, certificate_number, status, issued_at, student_id, cohort_id, certificate_type_id, certificate_snapshot"
    )
    .eq("verification_token", token)
    .maybeSingle<
      Pick<
        Certificate,
        | "id"
        | "certificate_number"
        | "status"
        | "issued_at"
        | "student_id"
        | "cohort_id"
        | "certificate_type_id"
        | "certificate_snapshot"
      >
    >();

  if (!certificate) {
    return NextResponse.json(
      { valid: false } satisfies PublicVerificationResult
    );
  }

  const snapshot = (certificate as typeof certificate & { certificate_snapshot?: Record<string, unknown> | null }).certificate_snapshot;
  if (snapshot) {
    const result: PublicVerificationResult = {
      valid: true,
      certificateNumber: certificate.certificate_number,
      recipientName: typeof snapshot.recipientName === "string" ? snapshot.recipientName : "",
      certificateType: typeof snapshot.certificateTypeName === "string" ? snapshot.certificateTypeName : "",
      cohortName: typeof snapshot.programName === "string" ? snapshot.programName : "",
      issuedAt: typeof snapshot.issueDate === "string" ? snapshot.issueDate : certificate.issued_at,
      status: certificate.status,
    };
    return NextResponse.json(result);
  }

  // New external certificates must always have a snapshot. Keep the legacy
  // lookup below limited to older cohort certificates with both IDs present.
  if (!certificate.student_id || !certificate.cohort_id) {
    return NextResponse.json({ valid: false } satisfies PublicVerificationResult);
  }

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

  const result: PublicVerificationResult = {
    valid: true,
    certificateNumber: certificate.certificate_number,
    recipientName: student?.full_name ?? "",
    certificateType: certType?.name ?? "",
    cohortName: cohort?.name ?? "",
    issuedAt: certificate.issued_at,
    status: certificate.status,
  };

  return NextResponse.json(result);
}
