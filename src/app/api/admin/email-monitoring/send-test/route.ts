import { NextRequest, NextResponse } from "next/server";
import { verifyAdminCookieAuth } from "@/lib/admin-auth";

// Fetch-proxy to Resend. Middleware checks the admin session first; the
// handler checks it again so a middleware change cannot turn this into an
// open mail relay. Node runtime: the session check imports admin-auth, which
// uses Node's crypto (an edge bundle cannot resolve it and fails the build).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const authError = await verifyAdminCookieAuth(req);
  if (authError) return authError;

  try {
    const { toEmail, subject } = await req.json();

    if (!toEmail || !toEmail.includes("@")) {
      return NextResponse.json({ error: "Invalid recipient email address" }, { status: 400 });
    }

    const resendApiKey = process.env.RESEND_API_KEY || "";

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "onboarding@resend.dev",
        to: toEmail,
        subject: subject || "Shoonaya — SMTP Delivery Test",
        html: `
          <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
            <h2 style="color: #ca8a04;">🕉️ Shoonaya — Email System Test</h2>
            <p>Namaste,</p>
            <p>This is a live transactional email test from the <strong>Shoonaya Admin Console</strong> verifying delivery via Resend SMTP.</p>
            <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #64748b;">Timestamp: ${new Date().toISOString()}</p>
          </div>
        `,
      }),
    });

    const result = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: result.message || "Failed to send email via Resend" },
        { status: res.status }
      );
    }

    return NextResponse.json({ success: true, messageId: result.id });
  } catch (error) {
    console.error("[admin/email-monitoring/send-test] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal error sending test email" },
      { status: 500 }
    );
  }
}
