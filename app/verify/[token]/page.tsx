import { getAdminClient } from "@/lib/supabase/admin";
import type {
  PublicVerificationResult,
  Certificate,
} from "@/lib/certificates/types";

const TOKEN_FORMAT = /^[0-9a-f]{32}$/;

async function lookupCertificate(
  token: string
): Promise<PublicVerificationResult> {
  if (!TOKEN_FORMAT.test(token)) return { valid: false };

  const admin = getAdminClient();

  const { data: certificate } = await admin
    .from("certificates")
    .select(
      "certificate_number, status, issued_at, student_id, cohort_id, certificate_type_id, certificate_snapshot"
    )
    .eq("verification_token", token)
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

export default async function VerifyPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token: rawToken } = await params;
  const token = rawToken.toLowerCase();

  const result = await lookupCertificate(token);

  return (
    <main className="flex min-h-[100dvh] items-center justify-center px-4 py-8 sm:px-6 sm:py-16">
      <div className="w-full max-w-md break-words rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm sm:p-8">
        {!result.valid ? (
          <>
            <p className="text-lg font-semibold text-rose-600">
              Not a valid certificate
            </p>
            <p className="mt-2 text-sm text-slate-500">
              We couldn&apos;t find a certificate matching this link. If you
              believe this is an error, contact Elora Tech Institute.
            </p>
          </>
        ) : (
          <>
            {result.status === "revoked" ? (
              <p className="mb-3 inline-flex items-center rounded-full bg-rose-100 px-3 py-1 text-xs font-medium text-rose-800">
                REVOKED
              </p>
            ) : (
              <p className="mb-3 inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800">
                Valid certificate
              </p>
            )}

            <h1 className="text-xl font-semibold text-ink-900">
              {result.recipientName}
            </h1>

            <p className="mt-1 text-sm text-slate-600">
              {result.certificateType}
            </p>

            <p className="text-sm text-slate-500">{result.cohortName}</p>

            <p className="mt-4 text-xs text-slate-400">
              Issued{" "}
              {result.issuedAt
                ? new Date(result.issuedAt).toLocaleDateString()
                : ""}{" "}
              · {result.certificateNumber}
            </p>

            {result.status === "revoked" ? null : (
              <p className="mt-6 text-sm text-slate-500">
                Certificate downloads are available through the recipient&apos;s secure email claim link.
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
