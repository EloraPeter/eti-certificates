import { NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import {
  isRateLimited,
  getClientIdentifier,
} from "@/lib/rateLimit/tokenBucket";

const TOKEN_FORMAT = /^[0-9a-f]{32}$/;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const identifier = getClientIdentifier(request);

  if (isRateLimited(identifier)) {
    return NextResponse.json(
      { error: "Too many requests" },
      { status: 429 }
    );
  }

  const { token: rawToken } = await params;
  const token = rawToken?.toLowerCase();

  if (!token || !TOKEN_FORMAT.test(token)) {
    return NextResponse.json(
      { error: "Invalid token" },
      { status: 400 }
    );
  }

  const admin = getAdminClient();

  const { data: certificate } = await admin
    .from("certificates")
    .select("status")
    .eq("verification_token", token)
    .maybeSingle<{ status: string }>();

  if (!certificate) {
    return NextResponse.json(
      { error: "Certificate not found" },
      { status: 404 }
    );
  }

  if (certificate.status !== "issued") {
    return NextResponse.json({ error: "Certificate is not available for download" }, { status: 410 });
  }

  // Verification QR tokens are public credentials by design. They must
  // never authorize a download; recipient downloads use expiring claim tokens.
  return NextResponse.json({ error: "Use the secure email claim link to download this certificate" }, { status: 403 });
}
