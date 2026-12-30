import {checkRateLimit} from "./rate-limit";
type SendCodeParams = {
  to: string;
  code: string;
  purpose: "VERIFY_EMAIL" | "RESET_PASSWORD";
};

function parseSender(rawFrom: string): { name: string; email: string } {
  const match = rawFrom.match(/^(.*)<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].trim() || "SUMUHUN",
      email: match[2].trim(),
    };
  }
  return {
    name: "SUMUHUN",
    email: rawFrom.trim(),
  };
}

function buildEmailContent(
  code: string,
  purpose: "VERIFY_EMAIL" | "RESET_PASSWORD",
) {
  if (purpose === "VERIFY_EMAIL") {
    return {
      subject: "Kode Verifikasi Email SUMUHUN (6 Digit)",
      textContent: `Kode verifikasi email SUMUHUN Anda adalah: ${code}\nKode berlaku selama 15 menit. Jangan bagikan kode ini kepada siapa pun.`,
      htmlContent: `
        <div style="font-family: sans-serif; line-height: 1.5; color: #0f172a;">
          <h2 style="color: #0b5dab; margin-bottom: 8px;">Verifikasi Email SUMUHUN</h2>
          <p>Masukkan kode 6 digit berikut untuk mengaktifkan akun Anda:</p>
          <div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; padding: 12px 18px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; display: inline-block; color: #0b5dab;">
            ${code}
          </div>
          <p style="font-size: 12px; color: #64748b; margin-top: 12px;">Kode berlaku selama 15 menit.</p>
        </div>
      `,
    };
  }

  return {
    subject: "Kode Reset Password SUMUHUN (6 Digit)",
    textContent: `Kode reset password SUMUHUN Anda adalah: ${code}\nKode berlaku selama 15 menit. Abaikan email ini jika Anda tidak meminta reset password.`,
    htmlContent: `
      <div style="font-family: sans-serif; line-height: 1.5; color: #0f172a;">
        <h2 style="color: #ff7a18; margin-bottom: 8px;">Reset Password SUMUHUN</h2>
        <p>Gunakan kode 6 digit berikut untuk mengatur ulang password akun Anda:</p>
        <div style="font-size: 28px; font-weight: 800; letter-spacing: 6px; padding: 12px 18px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; display: inline-block; color: #ff7a18;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #64748b; margin-top: 12px;">Kode berlaku selama 15 menit.</p>
      </div>
    `,
  };
}

export async function sendSixDigitCodeEmail({
  to,
  code,
  purpose,
}: SendCodeParams): Promise<void> {
  if(!checkRateLimit({key:"outgoing:"+to.toLowerCase(),limit:5,windowMs:900000}).allowed ||
     !checkRateLimit({key:"outgoing:global",limit:120,windowMs:86400000}).allowed)
    throw new Error("Batas pengiriman email tercapai.");
  const sender = parseSender(process.env.EMAIL_FROM || "");
  const content = buildEmailContent(code, purpose);
  const brevoApiKey = process.env.BREVO_API_KEY;

  if (brevoApiKey && sender.email) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: {
        "api-key": brevoApiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject: content.subject,
        textContent: content.textContent,
        htmlContent: content.htmlContent,
      }),
    });

    if (!res.ok) {
      throw new Error("Brevo HTTP " + res.status);
    }
    return;
  }

  throw new Error("BREVO_API_KEY belum diatur di environment.");
}
