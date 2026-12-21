import { VerificationView } from "@/components/verification/VerificationView";
import { lookupCertificate } from "@/lib/certificates/publicVerification";
import type { PublicVerificationResult } from "@/lib/certificates/types";
import { parseVerificationInput } from "@/lib/certificates/verificationInput";

export const dynamic = "force-dynamic";

export default async function VerificationHome({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code: input } = await searchParams;
  const parsed = parseVerificationInput(input || "");
  const code = (input || "").trim().slice(0, 80).toUpperCase();
  let result: PublicVerificationResult | undefined;
  try {
    if (code) result = parsed.kind === "token" ? await lookupCertificate(parsed.value)
      : parsed.kind === "number" ? await lookupCertificate(parsed.value, true) : { valid: false };
  } catch {
    return <VerificationView code={code} unavailable />;
  }
  return <VerificationView result={result} code={code} />;
}
