import { CertificateDownloadButton } from "@/components/verification/CertificateDownloadButton";
export function DownloadButton({ token }: { token: string }) {
  return <CertificateDownloadButton endpoint={`/api/claim/${token}`} filename="ETI-certificate.pdf" label="Download certificate" />;
}
