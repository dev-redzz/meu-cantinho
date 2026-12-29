import { ProsePage } from "@/components/public/prose-page";

export const metadata = { title: "Política de privacidade" };

export default function Privacy() {
  return (
    <ProsePage title="Política de privacidade" intro="Tratamos seus dados conforme a Lei Geral de Proteção de Dados (LGPD). Revise este texto com seu advogado antes de publicar a plataforma.">
      <section><h2>Dados coletados</h2><p>Nome, e-mail, telefone, CPF/CNPJ (quando informado), dados das reservas e comprovantes enviados.</p></section>
      <section><h2>Para que usamos</h2><ul><li>Criar e proteger sua conta;</li><li>Permitir que o proprietário receba, confirme e documente sua reserva;</li><li>Enviar avisos sobre reservas e pagamentos pelo painel e por e-mail;</li><li>Processar pagamentos online pelo Mercado Pago, quando o proprietário oferece essa opção.</li></ul></section>
      <section><h2>Compartilhamento</h2><p>Seus dados de reserva são compartilhados apenas com o proprietário do espaço reservado. Não vendemos dados pessoais.</p></section>
      <section><h2>Segurança</h2><p>Senhas são armazenadas com criptografia (bcrypt), as sessões são protegidas e os dados de cada proprietário ficam isolados dos demais.</p></section>
      <section><h2>Seus direitos</h2><p>Você pode pedir acesso, correção ou exclusão dos seus dados pelos canais da página de contato.</p></section>
    </ProsePage>
  );
}
