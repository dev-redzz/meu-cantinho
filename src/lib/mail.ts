import "server-only";

function parseFrom(raw: string | undefined) {
  const value = raw?.trim() || "Meu Cantinho <nao-responda@meucantinho.com.br>";
  const m = value.match(/^(.*)<([^>]+)>\s*$/);
  return m ? { name: m[1]!.trim().replace(/^"|"$/g, "") || "Meu Cantinho", email: m[2]!.trim() } : { name: "Meu Cantinho", email: value };
}

/**
 * Envio de e-mail transacional. Usa Brevo (BREVO_API_KEY) se configurado;
 * senão Resend (RESEND_API_KEY). Retorna false se nenhum estiver configurado ou se falhar.
 */
export async function sendEmail(to: string, subject: string, html: string) {
  const from = parseFrom(process.env.MAIL_FROM);
  try {
    if (process.env.BREVO_API_KEY) {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: from, to: [{ email: to }], subject, htmlContent: html }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) console.error("Brevo:", res.status, (await res.text()).slice(0, 300));
      return res.ok;
    }
    if (process.env.RESEND_API_KEY) {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: `${from.name} <${from.email}>`, to, subject, html }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) console.error("Resend:", res.status, (await res.text()).slice(0, 300));
      return res.ok;
    }
    return false;
  } catch (e) {
    console.error("E-mail:", e);
    return false;
  }
}

export const mailConfigured = () => Boolean(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY);
export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
