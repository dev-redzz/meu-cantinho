import Link from "next/link";
import { ProsePage } from "@/components/public/prose-page";
import { buttonClass } from "@/components/ui/button";

export const metadata = { title: "Como funciona" };

export default function HowItWorks() {
  return (
    <ProsePage title="Como funciona" intro="O Meu Cantinho conecta quem procura um espaço para o seu evento ou descanso a quem aluga chácaras, sítios, salões e casas de temporada.">
      <section>
        <h2>Para quem vai reservar</h2>
        <ol className="list-decimal space-y-2 pl-5">
          <li><b>Encontre o espaço.</b> Filtre por cidade, data livre, preço e número de pessoas. Veja fotos, comodidades, regras e o calendário de disponibilidade.</li>
          <li><b>Solicite a reserva.</b> Escolha as datas e envie o pedido. Você cria sua conta no mesmo passo e não paga nada nesse momento.</li>
          <li><b>Aguarde a confirmação.</b> O proprietário aprova o pedido e informa o valor do sinal. Você paga direto a ele: por Pix ou cartão pelo Mercado Pago (com confirmação automática) ou pela chave Pix dele, enviando o comprovante na sua área do cliente.</li>
          <li><b>Receba os documentos.</b> Contrato, comprovante de reserva e recibos ficam disponíveis para baixar em PDF.</li>
        </ol>
      </section>
      <section>
        <h2>Para quem aluga</h2>
        <p>Você cadastra seus espaços com fotos e preços (por diária, período, hora ou evento), recebe os pedidos no painel, conversa com o cliente pelo WhatsApp com mensagens prontas, confirma as datas e acompanha pagamentos, despesas e relatórios. O calendário impede reservas no mesmo período e você pode bloquear datas a qualquer momento.</p>
        <Link href="/para-proprietarios" className={buttonClass({ className: "mt-2" })}>Ver planos para proprietários</Link>
      </section>
      <section>
        <h2>Pagamentos</h2>
        <p>Os valores das reservas vão direto para o proprietário, pela conta Mercado Pago dele ou pela chave Pix. O Meu Cantinho registra os pagamentos e emite os comprovantes, mas não retém o dinheiro da locação.</p>
      </section>
    </ProsePage>
  );
}
