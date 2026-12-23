import { generateCertificatePdf } from "@/lib/certificates/pdf/generate";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 70) : "";
  const programme = typeof body?.programme === "string" ? body.programme.trim().slice(0, 80) : "";
  if (!name || !programme) return Response.json({ error: "Enter a name and programme." }, { status: 400 });
  try {
    const pdf = await generateCertificatePdf({
      recipientName: name,
      certificateTypeName: "Certificate of Completion",
      cohortName: programme,
      certificateNumber: "PREVIEW",
      issuedAt: new Date().toISOString(),
      verificationToken: "",
      verificationUrl: "https://www.eloratechinstitute.com/certificates",
      templatePath: "/certificate-templates/eti-master-founder-v2.png",
    });
    return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The preview could not be prepared." }, { status: 500 });
  }
}
