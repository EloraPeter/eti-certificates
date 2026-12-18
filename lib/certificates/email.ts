import "server-only";

export type OutboundEmail = { to: string; subject: string; html: string; text: string };

export async function sendResendEmail(email: OutboundEmail): Promise<{ id: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL ?? "Elora Tech Institute <certificates@eloratechinstitute.com>";
  const replyTo = process.env.RESEND_REPLY_TO ?? "eloratechinstitute@gmail.com";
  if (!key || !from) throw new Error("Resend is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.");
  const usageResponse = await fetch("https://api.resend.com/usage", {
    headers: { Authorization: `Bearer ${key}` }, cache: "no-store",
  });
  const usage = await usageResponse.json().catch(() => null);
  const daily = usage?.emails?.daily;
  const monthly = usage?.emails?.monthly;
  if (!usageResponse.ok || !Number.isFinite(daily?.used) || !Number.isFinite(daily?.limit) || !Number.isFinite(monthly?.used) || !Number.isFinite(monthly?.limit)) {
    throw new Error("Could not confirm Resend usage. No email was sent.");
  }
  if (daily.used >= Math.min(daily.limit, 100) || monthly.used >= Math.min(monthly.limit, 3000)) {
    throw new Error("Resend daily or monthly email limit reached. No email was sent.");
  }
  const support = escapeHtml(replyTo);
  const html = `${email.html}<p>Lost your link or need help? Contact <a href="mailto:${support}">${support}</a>.</p>`;
  const text = `${email.text}\n\nLost your link or need help? Contact ${replyTo}.`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, reply_to: replyTo, to: [email.to], subject: email.subject, html, text }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.id !== "string") {
    const error = new Error(typeof result.message === "string" ? result.message : `Resend returned ${response.status}`);
    (error as Error & { status?: number }).status = response.status;
    throw error;
  }
  return { id: result.id };
}

export function siteUrl(path: string): string {
  const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://certificates.eloratechinstitute.com").replace(/\/$/, "");
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function escapeHtml(value: string): string {
  const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, (char) => entities[char] ?? char);
}
