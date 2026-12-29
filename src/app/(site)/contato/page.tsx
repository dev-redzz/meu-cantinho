import { Mail, MessageCircle } from "lucide-react";
import { ProsePage } from "@/components/public/prose-page";
import { whatsappHref } from "@/lib/utils";

export const metadata = { title: "Contato" };

export default function Contact() {
  const email = process.env.SUPPORT_EMAIL;
  const wa = whatsappHref(process.env.SUPPORT_WHATSAPP, "Olá! Preciso de ajuda com o Meu Cantinho.");
  return (
    <ProsePage title="Contato" intro="Dúvidas sobre uma reserva? Fale primeiro com o proprietário do espaço, pela página dele ou pela sua área do cliente. Para assuntos da plataforma, use os canais abaixo.">
      <div className="grid gap-4 sm:grid-cols-2">
        {email && (
          <a href={`mailto:${email}`} className="card flex items-center gap-4 p-5 hover:bg-canvas">
            <Mail className="size-6 text-brand-600" /><span><span className="block font-semibold">E-mail</span><span className="text-sm text-muted">{email}</span></span>
          </a>
        )}
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-4 p-5 hover:bg-canvas">
            <MessageCircle className="size-6 text-brand-600" /><span><span className="block font-semibold">WhatsApp</span><span className="text-sm text-muted">Atendimento da plataforma</span></span>
          </a>
        )}
        {!email && !wa && <p className="text-muted">Os canais de atendimento da plataforma ainda não foram configurados.</p>}
      </div>
    </ProsePage>
  );
}
