# Meu Cantinho

SaaS multiempresa para divulgação, gestão e reserva de chácaras, sítios, salões, casas de temporada e espaços para eventos.

**Stack:** Next.js 15 (App Router, Server Actions) · TypeScript · PostgreSQL · Drizzle ORM · Tailwind CSS v4 · Motion (animações) · Recharts · React-PDF · Zod.

## Rodar localmente

Requisitos: Node 20.9+ e PostgreSQL 14+.

```cmd
copy .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Abra http://localhost:3000. O `db:seed` cria os 3 planos e o administrador geral com `ADMIN_EMAIL` / `ADMIN_PASSWORD` do `.env`.

## Subir para o GitHub (cmd)

```cmd
cd caminho\do\meu-cantinho
git init
git add .
git commit -m "Meu Cantinho v1"
git branch -M main
git remote add origin https://github.com/dev-redzz/meu-cantinho.git
git push -u origin main
```

## Deploy no Railway

1. **New Project → Deploy from GitHub repo** → escolha `meu-cantinho`. O Railway usa o `Dockerfile` e o `railway.json` automaticamente.
2. No mesmo projeto: **+ New → Database → PostgreSQL**.
3. No serviço do app, aba **Variables**, adicione:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (referência ao banco)
   - `APP_URL` = a URL pública do app (ex.: `https://meu-cantinho.up.railway.app`)
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD` (mín. 8 caracteres), `ADMIN_NAME`
   - `CRON_SECRET` = um texto aleatório com 16+ caracteres
   - `APP_SECRET` = outro texto aleatório com 16+ caracteres
   - `MP_ACCESS_TOKEN` = Access Token de produção do Mercado Pago da plataforma (para receber as mensalidades)
4. **Settings → Networking → Generate Domain**.
5. A cada deploy o container roda as migrações e o seed sozinho (`npm run start:prod`) e o Railway confere `/api/health`.

**Lembretes automáticos (opcional):** crie um Cron no Railway (ou cron-job.org) chamando a cada hora
`GET {APP_URL}/api/cron/lembretes` com o header `Authorization: Bearer {CRON_SECRET}`.
Sem isso, os lembretes de "reserva próxima" também são gerados quando o proprietário abre o dashboard.

## Variáveis opcionais

| Variável | Para quê |
|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Botão "Continuar com Google". URI de redirecionamento: `{APP_URL}/api/auth/google/callback` |
| `BREVO_API_KEY` (ou `RESEND_API_KEY`), `MAIL_FROM` | Envio do e-mail de "Esqueci minha senha". Brevo tem prioridade se as duas existirem. `MAIL_FROM` precisa ser um remetente verificado no provedor |
| `MP_ACCESS_TOKEN` | Access Token de produção do Mercado Pago **da plataforma**: recebe as mensalidades dos proprietários (Pix e cartão) |
| `MP_WEBHOOK_SECRET` | Assinatura secreta dos webhooks do Mercado Pago (opcional, recomendado) |
| `APP_SECRET` | Chave (16+ caracteres) que criptografa os tokens do Mercado Pago dos proprietários. Não troque depois de configurar |
| `SUPPORT_EMAIL`, `SUPPORT_WHATSAPP` | Canais exibidos em /contato |

## Mercado Pago

- **Mensalidades:** com `MP_ACCESS_TOKEN` configurado, o proprietário paga em **Assinatura** por Pix (QR Code) ou cartão/boleto. A rotina diária (`/api/cron/lembretes`) gera a cobrança do mês 5 dias antes do vencimento e marca em atraso quem não pagou.
- **Reservas:** cada proprietário conecta a própria conta em **Configurações → Receber pelo Mercado Pago** (Access Token de produção, guardado criptografado). O cliente paga sinal ou saldo por Pix ou cartão e o dinheiro cai direto na conta do proprietário.
- **Confirmação automática:** o webhook `{APP_URL}/api/webhooks/mercadopago` recebe os avisos; o sistema sempre consulta o pagamento na API do Mercado Pago antes de aplicar (aviso falso não confirma nada). Se o webhook atrasar, a tela do QR Code também consulta o status sozinha.
- No painel de desenvolvedor do Mercado Pago da plataforma, cadastre o webhook acima com o evento **Pagamentos**.

## WhatsApp

As conversas são feitas pelo WhatsApp do próprio proprietário: no detalhe da reserva há um botão com mensagens prontas (confirmar pedido, pedir sinal, confirmação, lembrete, saldo, cancelamento) que abre o WhatsApp com o texto preenchido. Não depende de API paga.

## Perfis e áreas

| Perfil | Área | O que faz |
|---|---|---|
| Visitante | `/`, `/espacos`, `/espacos/[slug]` | Busca por cidade, categoria, data livre, preço e capacidade; galeria; calendário de disponibilidade; solicita reserva criando a conta no mesmo passo |
| Cliente | `/minha-conta` | Reservas, Pix (QR + copia e cola gerados com a chave do proprietário), envio de comprovante, contratos e recibos em PDF, pedido de cancelamento |
| Proprietário / equipe | `/painel` | Dashboard, espaços (fotos, preços por diária/período/hora/evento), calendário, reservas, bloqueios, clientes, financeiro, contratos, notificações, equipe com permissões, assinatura, configurações |
| Administrador geral | `/admin` | Empresas (suspender/reativar, assinatura), planos (preço, limites, recursos), cobranças SaaS, moderação de espaços, usuários |

## Segurança

- Senhas com bcrypt (custo 12); sessões aleatórias guardadas como hash SHA-256 no banco, cookie `httpOnly` + `SameSite=Lax` + `Secure` em produção.
- Limite de tentativas de login, cadastro, reserva e envio de comprovante (por IP/usuário, guardado no banco).
- **Isolamento multiempresa:** toda consulta do painel filtra pelo `tenant_id` vindo da sessão, nunca do formulário. IDs de outra empresa retornam 404 (testado).
- Conflito de reservas bloqueado no próprio PostgreSQL (`EXCLUDE USING gist` em `tstzrange`), além da checagem na aplicação.
- Validação com Zod em todas as ações do servidor; Server Actions já verificam a origem (proteção CSRF); React escapa todo conteúdo (XSS).
- Arquivos (fotos e comprovantes) ficam no banco: as imagens são reprocessadas com sharp (removendo metadados) e os comprovantes só são servidos ao dono da empresa ou ao cliente da reserva.
- Cabeçalhos HSTS, X-Frame-Options, nosniff, Referrer-Policy e Permissions-Policy.

## Banco de dados (tabelas)

`plans`, `tenants`, `users`, `sessions`, `rate_limits`, `password_resets`, `files`, `spaces`, `space_images`, `price_rules`, `blocked_dates`, `customers`, `reservations`, `reservation_events`, `payments`, `expenses`, `notifications`, `subscription_payments`, `mp_charges`.

Migrações em `drizzle/`. Para alterar o schema: edite `src/db/schema.ts` → `npm run db:generate` → `npm run db:migrate`.

## Estrutura

```
src/
  app/
    (site)/        site público (home, catálogo, página do espaço, institucionais)
    (auth)/        login, cadastros, recuperação de senha + actions de autenticação
    painel/        painel do proprietário (cada módulo com sua actions.ts)
    minha-conta/   área do cliente
    admin/         painel do administrador geral
    api/           imagens, arquivos, PDFs, Google OAuth, cron, health
  components/      ui/ (botões, formulários, modais), panel/, public/, customer/, admin/
  db/              schema e conexão
  lib/             auth, reservas, disponibilidade, preços, finanças, Pix, PDFs, notificações
drizzle/           migrações SQL
scripts/           migrate.mjs e seed.mjs (rodam no start de produção)
```

## Próximos passos sugeridos

- Assinatura recorrente no cartão (Mercado Pago Assinaturas/preapproval).
- Avaliações de clientes após a reserva concluída.
