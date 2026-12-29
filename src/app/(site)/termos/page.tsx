import { ProsePage } from "@/components/public/prose-page";

export const metadata = { title: "Termos de uso" };

export default function Terms() {
  return (
    <ProsePage title="Termos de uso" intro="Ao usar o Meu Cantinho você concorda com as regras abaixo. Revise este texto com seu advogado antes de publicar a plataforma.">
      <section><h2>1. O serviço</h2><p>O Meu Cantinho é uma plataforma de divulgação e gestão de reservas de espaços. A locação é contratada diretamente entre proprietário e cliente, que são os únicos responsáveis pelo acordo, pelos pagamentos e pelo uso do espaço.</p></section>
      <section><h2>2. Contas</h2><p>Você é responsável pelas informações que cadastra e pela guarda da sua senha. Contas com informações falsas ou uso indevido podem ser suspensas.</p></section>
      <section><h2>3. Proprietários</h2><p>Proprietários garantem ter direito de anunciar os espaços, mantêm preços, fotos e disponibilidade atualizados e cumprem as condições informadas aos clientes. A assinatura é mensal e pode ser alterada ou cancelada conforme o plano contratado.</p></section>
      <section><h2>4. Clientes</h2><p>Clientes se comprometem a respeitar as regras de utilização, a capacidade e os horários do espaço, e a política de cancelamento informada pelo proprietário.</p></section>
      <section><h2>5. Limitação de responsabilidade</h2><p>A plataforma não se responsabiliza por danos, cancelamentos ou divergências entre as partes, mas pode auxiliar com os registros disponíveis no sistema.</p></section>
    </ProsePage>
  );
}
