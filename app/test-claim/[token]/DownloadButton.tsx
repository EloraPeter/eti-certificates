import { CertificateDownloadButton } from "@/components/verification/CertificateDownloadButton";
export function DownloadButton({ token }: { token: string }) {
  return <CertificateDownloadButton endpoint={`/api/test-claim/${token}`} filename="ETI-certificate-test.pdf" label="Download test certificate" />;
}
