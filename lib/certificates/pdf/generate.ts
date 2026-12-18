import "server-only";
import { renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import React from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { CertificatePdfDocument } from "./template";

export interface GenerateCertificatePdfInput {
  recipientName: string;
  certificateTypeName: string;
  cohortName: string;
  certificateNumber: string;
  issuedAt: string; // ISO timestamp
  verificationToken: string;
  templatePath?: string | null;
  verificationUrl?: string;
  instructorName?: string | null;
  instructorSignaturePath?: string | null;
  includeInstructorSignature?: boolean;
}

// Generates the PDF entirely server-side — no external QR-generation
// service (per directive §11): the `qrcode` npm package renders the
// QR code locally as a data URL, embedded directly in the PDF.
//
// The QR code encodes the verification URL built from the RANDOM
// token, never the certificate number — see buildVerificationUrl().
export async function generateCertificatePdf(input: GenerateCertificatePdfInput): Promise<Buffer> {
  const verificationUrl = input.verificationUrl ?? buildVerificationUrl(input.verificationToken);
  const qrDataUrl = await QRCode.toDataURL(verificationUrl, {
    margin: 1,
    width: 256,
    color: { dark: "#0F172A", light: "#FFFFFF" },
  });

  const issuedAtDisplay = new Date(input.issuedAt).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  let masterDataUrl: string | undefined;
  let instructorSignatureDataUrl: string | undefined;
  if (input.templatePath?.startsWith("/")) {
    const publicRoot = path.resolve(process.cwd(), "public", "certificate-templates");
    if (!input.templatePath.startsWith("/certificate-templates/") || input.templatePath.includes("..")) {
      throw new Error("Certificate template path must be under /certificate-templates");
    }
    const resolved = path.resolve(publicRoot, input.templatePath.slice("/certificate-templates/".length));
    if (!resolved.startsWith(`${publicRoot}${path.sep}`)) {
      throw new Error("Certificate template path must stay within the public template directory");
    }
    const asset = await readFile(resolved);
    masterDataUrl = `data:image/png;base64,${asset.toString("base64")}`;
  }
  if (input.includeInstructorSignature && input.instructorSignaturePath) {
    if (!input.instructorSignaturePath.startsWith("/certificate-templates/") || input.instructorSignaturePath.includes("..")) {
      throw new Error("Instructor signature path must be under /certificate-templates");
    }
    const publicRoot = path.resolve(process.cwd(), "public", "certificate-templates");
    const resolved = path.resolve(publicRoot, input.instructorSignaturePath.slice("/certificate-templates/".length));
    if (!resolved.startsWith(`${publicRoot}${path.sep}`)) throw new Error("Instructor signature path is invalid");
    const asset = await readFile(resolved);
    instructorSignatureDataUrl = `data:image/png;base64,${asset.toString("base64")}`;
  }

  const document = React.createElement(CertificatePdfDocument, {
    recipientName: input.recipientName,
    certificateTypeName: input.certificateTypeName,
    cohortName: input.cohortName,
    certificateNumber: input.certificateNumber,
    issuedAtDisplay,
    qrDataUrl,
    masterDataUrl,
    instructorName: input.instructorName,
    instructorSignatureDataUrl,
  }) as React.ReactElement;

  const buffer = await renderToBuffer(document);

  return buffer;
}

export function buildVerificationUrl(verificationToken: string): string {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://certificates.eloratechinstitute.com";
  return `${base.replace(/\/$/, "")}/verify/${verificationToken}`;
}
