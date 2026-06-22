import pino from "pino";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });

type VerificationEmail = {
  email: string;
  token: string;
};

export async function sendVerificationEmail({ email, token }: VerificationEmail): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    logger.warn({ emailDomain: email.split("@")[1] }, "verification email skipped because RESEND_API_KEY is not configured");
    return false;
  }

  const verifyUrl = `${process.env.WEB_URL ?? "http://localhost:3000"}/verify-email?token=${encodeURIComponent(token)}`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "北极光 <noreply@example.com>",
      to: [email],
      subject: "验证你的北极光账户",
      html: `
        <div style="background:#070b0f;color:#edf7f3;font-family:Arial,sans-serif;padding:40px">
          <div style="max-width:560px;margin:auto;background:#0d1419;border:1px solid #1f302d;border-radius:20px;padding:32px">
            <p style="color:#44e8b3;font-size:12px;letter-spacing:.16em;text-transform:uppercase">BEIJIGUANG AI RELAY</p>
            <h1 style="font-size:28px;margin:18px 0 12px">验证你的邮箱</h1>
            <p style="color:#9aa7a2;line-height:1.7">点击下面的按钮完成邮箱验证。链接将在 24 小时后失效。</p>
            <a href="${verifyUrl}" style="display:inline-block;margin-top:20px;background:#44e8b3;color:#062018;text-decoration:none;padding:13px 22px;border-radius:999px;font-weight:700">验证邮箱</a>
          </div>
        </div>`,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const body = await response.text();
    logger.error({ status: response.status, body: body.slice(0, 300) }, "verification email delivery failed");
    throw new Error("EMAIL_DELIVERY_FAILED");
  }
  return true;
}
