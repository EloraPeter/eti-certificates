import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";

export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/i.test(token)) return NextResponse.json({ error: "Invalid or expired claim link." }, { status: 404 });
  const hash = createHash("sha256").update(token.toLowerCase()).digest("hex");
  const db = getAdminClient();
  const { data: claim } = await db.from("certificate_claims").select("id, certificate_id, expires_at, consumed_at, invalidated_at, delivery_status").eq("token_hash", hash).maybeSingle();
  if (!claim || claim.delivery_status !== "sent" || claim.consumed_at || claim.invalidated_at || new Date(claim.expires_at).getTime() < Date.now()) return NextResponse.json({ error: "This claim link is invalid, expired, or already used." }, { status: 410 });
  const { data: cert } = await db.from("certificates").select("pdf_path, status, certificate_number").eq("id", claim.certificate_id).maybeSingle();
  if (!cert || cert.status !== "issued") return NextResponse.json({ error: "This certificate is not available for download." }, { status: 410 });
  if (!cert.pdf_path) return NextResponse.json({ error: "Certificate file is not ready." }, { status: 404 });
  const { data: file, error: fileError } = await db.storage.from("certificates").download(cert.pdf_path);
  if (fileError || !file) return NextResponse.json({ error: "Certificate file is unavailable." }, { status: 404 });
  const consumedAt = new Date().toISOString();

  const { data: consumed, error: consumeError } = await db
    .from("certificate_claims")
    .update({ consumed_at: consumedAt })
    .eq("id", claim.id)
    .eq("delivery_status", "sent")
    .is("consumed_at", null)
    .is("invalidated_at", null)
    .gt("expires_at", consumedAt)
    .select("id")
    .maybeSingle();

  if (consumeError || !consumed) {
    return NextResponse.json(
      { error: "This claim link is invalid, expired, or already used." },
      { status: 410 }
    );
  }
  // Recheck after loading the private object so a concurrent revocation
  // cannot leave this handler serving a certificate already marked revoked.
  const { data: latest } = await db.from("certificates").select("status").eq("id", claim.certificate_id).maybeSingle();
  if (!latest || latest.status !== "issued") return NextResponse.json({ error: "This certificate is not available for download." }, { status: 410 });
  return new NextResponse(new Uint8Array(await file.arrayBuffer()), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${cert.certificate_number}.pdf"`, "Cache-Control": "no-store" } });
}
