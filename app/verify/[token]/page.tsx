import { VerificationView } from "@/components/verification/VerificationView";
import { lookupCertificate } from "@/lib/certificates/publicVerification";

export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    const result = await lookupCertificate(token.toLowerCase());
    return <VerificationView result={result} />;
  } catch {
    return <VerificationView unavailable />;
  }
}
