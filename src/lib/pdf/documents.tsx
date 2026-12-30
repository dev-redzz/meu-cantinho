import path from "node:path";
import { Document, Page, Text, View, Image, StyleSheet } from "@react-pdf/renderer";

const NAVY = "#0a1f5c";
const BLUE = "#0b5fe8";
const MUTED = "#5f6c86";
const LINE = "#e5eaf2";
const LOGO = path.join(process.cwd(), "public", "img", "logo-icon.png");

const s = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 56, paddingHorizontal: 44, fontSize: 10, fontFamily: "Helvetica", color: "#0e1a3a", lineHeight: 1.45 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 2, borderBottomColor: BLUE, paddingBottom: 12, marginBottom: 18 },
  brand: { flexDirection: "row", alignItems: "center" },
  brandText: { fontFamily: "Helvetica-Bold", fontSize: 15, color: NAVY, lineHeight: 1 },
  docTitle: { fontFamily: "Helvetica-Bold", fontSize: 13, color: NAVY, textAlign: "right" },
  docSub: { fontSize: 9, color: MUTED, textAlign: "right" },
  h2: { fontFamily: "Helvetica-Bold", fontSize: 11, color: NAVY, marginTop: 14, marginBottom: 6 },
  box: { borderWidth: 1, borderColor: LINE, borderRadius: 6, padding: 10 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  label: { color: MUTED },
  bold: { fontFamily: "Helvetica-Bold" },
  grid2: { flexDirection: "row", gap: 10 },
  col: { flex: 1 },
  para: { marginBottom: 6, textAlign: "justify" },
  footer: { position: "absolute", bottom: 24, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: MUTED, borderTopWidth: 1, borderTopColor: LINE, paddingTop: 6 },
  sign: { marginTop: 48, flexDirection: "row", gap: 30 },
  signLine: { flex: 1, borderTopWidth: 1, borderTopColor: "#0e1a3a", paddingTop: 4, textAlign: "center", fontSize: 9 },
  tableHead: { flexDirection: "row", backgroundColor: "#f6f8fc", paddingVertical: 5, paddingHorizontal: 6, fontFamily: "Helvetica-Bold", fontSize: 9, color: MUTED },
  tableRow: { flexDirection: "row", paddingVertical: 5, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: LINE, fontSize: 9 },
  total: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: NAVY },
});

function Header({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={s.header} fixed>
      <View style={s.brand}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image src={LOGO} style={{ width: 34, height: 34, marginRight: 8 }} />
        <View>
          <Text style={s.brandText}>Meu</Text>
          <Text style={s.brandText}>Cantinho</Text>
        </View>
      </View>
      <View>
        <Text style={s.docTitle}>{title}</Text>
        {subtitle && <Text style={s.docSub}>{subtitle}</Text>}
      </View>
    </View>
  );
}

function Footer({ issued }: { issued: string }) {
  return (
    <View style={s.footer} fixed>
      <Text>Documento gerado pelo Meu Cantinho em {issued}</Text>
      <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

export function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={s.label}>{k}</Text>
      <Text style={bold ? s.bold : undefined}>{v}</Text>
    </View>
  );
}

export type Party = { name: string; document?: string | null; email?: string | null; phone?: string | null; address?: string | null };

export type ReservationDocData = {
  issued: string;
  code: string;
  status: string;
  owner: Party & { business: string };
  customer: Party;
  space: { name: string; category: string; address: string; capacity: number; rules: string | null };
  period: { start: string; end: string; startTime: string; endTime: string; guests: number; eventType: string | null };
  price: { label: string; unit: string; quantity: string; total: string; rent: string; deposit: string; paid: string; remaining: string; afterDeposit: string; fees: { label: string; amount: string; refundable: boolean }[] };
  paymentMethod: string;
  payments: { date: string; kind: string; method: string; amount: string }[];
  cancelPolicy: string | null;
  extraTerms: string | null;
  city: string;
  today: string;
};

export function ContractDoc({ d }: { d: ReservationDocData }) {
  const clauses = [
    `Objeto. O LOCADOR cede ao LOCATÁRIO, em caráter temporário, o uso do espaço "${d.space.name}" (${d.space.category}), situado em ${d.space.address}, para ${d.period.eventType ? `realização de ${d.period.eventType}` : "uso recreativo/evento"}, com capacidade máxima de ${d.space.capacity} pessoas.`,
    `Período. A locação compreende de ${d.period.start} às ${d.period.startTime} até ${d.period.end} às ${d.period.endTime}, com público previsto de ${d.period.guests} pessoa(s). A permanência além do horário acordado depende de autorização do LOCADOR e poderá gerar cobrança adicional.`,
    `Valor. O valor total da locação é de ${d.price.total}${d.price.fees.length ? `, sendo ${d.price.rent} de locação (${d.price.quantity} × ${d.price.unit} — ${d.price.label}) e ${d.price.fees.map((f) => `${f.amount} de ${f.label}${f.refundable ? " (caução, a ser devolvida ao LOCATÁRIO após a vistoria de saída, descontados eventuais danos)" : ""}`).join("; ")}` : ` (${d.price.quantity} × ${d.price.unit} — ${d.price.label})`}. Para garantia da data, o LOCATÁRIO pagará sinal de ${d.price.deposit}, ficando o saldo de ${d.price.afterDeposit} para pagamento até a data de entrada, salvo outro acordo por escrito. Forma de pagamento: ${d.paymentMethod}.`,
    `Conservação. O LOCATÁRIO se compromete a zelar pelo imóvel, mobiliário e equipamentos, respondendo por danos causados por si, seus convidados ou prestadores de serviço, e a devolver o espaço nas mesmas condições em que o recebeu.`,
    `Regras de utilização. O LOCATÁRIO declara conhecer e aceitar as regras do espaço${d.space.rules ? ", transcritas abaixo" : ""}, bem como a legislação aplicável quanto a ruído, segurança e lotação.`,
    `Cancelamento. ${d.cancelPolicy ?? "Em caso de desistência, as partes negociarão a devolução dos valores pagos, considerando a antecedência do aviso."}`,
    `Foro. Fica eleito o foro da comarca de ${d.city} para dirimir quaisquer dúvidas oriundas deste contrato.`,
  ];
  return (
    <Document title={`Contrato ${d.code}`} author="Meu Cantinho">
      <Page size="A4" style={s.page}>
        <Header title="Contrato de Locação Temporária" subtitle={`Reserva ${d.code}`} />
        <View style={s.grid2}>
          <View style={[s.box, s.col]}>
            <Text style={[s.bold, { color: NAVY, marginBottom: 4 }]}>LOCADOR</Text>
            <Text>{d.owner.business}</Text>
            <Text style={s.label}>Responsável: {d.owner.name}</Text>
            {d.owner.document ? <Text style={s.label}>CPF/CNPJ: {d.owner.document}</Text> : null}
            {d.owner.phone ? <Text style={s.label}>Telefone: {d.owner.phone}</Text> : null}
            {d.owner.email ? <Text style={s.label}>E-mail: {d.owner.email}</Text> : null}
          </View>
          <View style={[s.box, s.col]}>
            <Text style={[s.bold, { color: NAVY, marginBottom: 4 }]}>LOCATÁRIO</Text>
            <Text>{d.customer.name}</Text>
            <Text style={s.label}>CPF: {d.customer.document || "____________________"}</Text>
            {d.customer.phone ? <Text style={s.label}>Telefone: {d.customer.phone}</Text> : null}
            {d.customer.email ? <Text style={s.label}>E-mail: {d.customer.email}</Text> : null}
          </View>
        </View>
        <Text style={s.h2}>Cláusulas</Text>
        {clauses.map((c, i) => (
          <Text key={i} style={s.para}>
            <Text style={s.bold}>{i + 1}. </Text>
            {c}
          </Text>
        ))}
        {d.space.rules ? (
          <>
            <Text style={s.h2}>Regras do espaço</Text>
            <Text style={s.para}>{d.space.rules}</Text>
          </>
        ) : null}
        {d.extraTerms ? (
          <>
            <Text style={s.h2}>Condições adicionais</Text>
            <Text style={s.para}>{d.extraTerms}</Text>
          </>
        ) : null}
        <Text style={{ marginTop: 16 }}>{d.city}, {d.today}.</Text>
        <View style={s.sign} wrap={false}>
          <Text style={s.signLine}>{d.owner.name}{"\n"}LOCADOR</Text>
          <Text style={s.signLine}>{d.customer.name}{"\n"}LOCATÁRIO</Text>
        </View>
        <Footer issued={d.issued} />
      </Page>
    </Document>
  );
}

export function ReservationReceiptDoc({ d }: { d: ReservationDocData }) {
  return (
    <Document title={`Comprovante ${d.code}`} author="Meu Cantinho">
      <Page size="A4" style={s.page}>
        <Header title="Comprovante de Reserva" subtitle={`${d.code} · ${d.status}`} />
        <View style={s.grid2}>
          <View style={[s.box, s.col]}>
            <Text style={[s.bold, { color: NAVY }]}>{d.space.name}</Text>
            <Text style={s.label}>{d.space.category} · {d.space.address}</Text>
            <View style={{ marginTop: 6 }}>
              <Row k="Entrada" v={`${d.period.start} ${d.period.startTime}`} />
              <Row k="Saída" v={`${d.period.end} ${d.period.endTime}`} />
              <Row k="Pessoas" v={String(d.period.guests)} />
            </View>
          </View>
          <View style={[s.box, s.col]}>
            <Text style={[s.bold, { color: NAVY }]}>Cliente</Text>
            <Text>{d.customer.name}</Text>
            {d.customer.phone ? <Text style={s.label}>{d.customer.phone}</Text> : null}
            {d.customer.email ? <Text style={s.label}>{d.customer.email}</Text> : null}
            <Text style={[s.bold, { color: NAVY, marginTop: 8 }]}>Proprietário</Text>
            <Text>{d.owner.business}</Text>
            {d.owner.phone ? <Text style={s.label}>{d.owner.phone}</Text> : null}
          </View>
        </View>
        <Text style={s.h2}>Valores</Text>
        <View style={s.box}>
          <Row k={`${d.price.label} (${d.price.quantity} × ${d.price.unit})`} v={d.price.rent} />
          {d.price.fees.map((f, i) => <Row key={i} k={f.refundable ? `${f.label} (caução)` : f.label} v={f.amount} />)}
          <Row k="Total" v={d.price.total} />
          <Row k="Sinal previsto" v={d.price.deposit} />
          <Row k="Total pago" v={d.price.paid} />
          <View style={s.total}>
            <Text style={s.bold}>Saldo restante</Text>
            <Text style={s.bold}>{d.price.remaining}</Text>
          </View>
        </View>
        {d.payments.length > 0 && (
          <>
            <Text style={s.h2}>Pagamentos confirmados</Text>
            <View style={s.tableHead}>
              <Text style={{ flex: 1 }}>Data</Text>
              <Text style={{ flex: 1 }}>Referente</Text>
              <Text style={{ flex: 1 }}>Forma</Text>
              <Text style={{ flex: 1, textAlign: "right" }}>Valor</Text>
            </View>
            {d.payments.map((p, i) => (
              <View key={i} style={s.tableRow}>
                <Text style={{ flex: 1 }}>{p.date}</Text>
                <Text style={{ flex: 1 }}>{p.kind}</Text>
                <Text style={{ flex: 1 }}>{p.method}</Text>
                <Text style={{ flex: 1, textAlign: "right" }}>{p.amount}</Text>
              </View>
            ))}
          </>
        )}
        <Footer issued={d.issued} />
      </Page>
    </Document>
  );
}

export function PaymentReceiptDoc({ d, payment }: { d: ReservationDocData; payment: { date: string; kind: string; method: string; amount: string; id: string } }) {
  return (
    <Document title={`Recibo ${d.code}`} author="Meu Cantinho">
      <Page size="A5" orientation="landscape" style={s.page}>
        <Header title="Recibo de Pagamento" subtitle={`Reserva ${d.code}`} />
        <Text style={{ fontSize: 11, marginBottom: 10 }}>
          Recebi(emos) de <Text style={s.bold}>{d.customer.name}</Text> a importância de <Text style={s.bold}>{payment.amount}</Text>, referente ao{" "}
          {payment.kind.toLowerCase()} da locação do espaço <Text style={s.bold}>{d.space.name}</Text> para o período de {d.period.start} a {d.period.end}.
        </Text>
        <View style={s.box}>
          <Row k="Data do pagamento" v={payment.date} />
          <Row k="Forma" v={payment.method} />
          <Row k="Total da reserva" v={d.price.total} />
          <Row k="Total pago até agora" v={d.price.paid} />
          <Row k="Saldo restante" v={d.price.remaining} bold />
        </View>
        <View style={[s.sign, { marginTop: 30 }]}>
          <Text style={s.signLine}>{d.owner.business}{"\n"}{d.owner.document ? `CPF/CNPJ ${d.owner.document}` : d.owner.name}</Text>
        </View>
        <Footer issued={d.issued} />
      </Page>
    </Document>
  );
}

export type ReportData = {
  issued: string;
  business: string;
  period: string;
  totals: { expected: string; received: string; pending: string; expenses: string; balance: string };
  bySpace: { name: string; reservations: number; received: string }[];
  payments: { date: string; code: string; space: string; customer: string; method: string; amount: string }[];
  expenses: { date: string; description: string; category: string; space: string; amount: string }[];
};

export function FinanceReportDoc({ d }: { d: ReportData }) {
  return (
    <Document title={`Relatório financeiro ${d.period}`} author="Meu Cantinho">
      <Page size="A4" style={s.page}>
        <Header title="Relatório Financeiro" subtitle={`${d.business} · ${d.period}`} />
        <View style={s.grid2}>
          {[
            ["Previsto", d.totals.expected],
            ["Recebido", d.totals.received],
            ["Pendente", d.totals.pending],
            ["Despesas", d.totals.expenses],
            ["Saldo", d.totals.balance],
          ].map(([k, v]) => (
            <View key={k} style={[s.box, s.col]}>
              <Text style={[s.label, { fontSize: 8 }]}>{k}</Text>
              <Text style={[s.bold, { fontSize: 11, color: NAVY }]}>{v}</Text>
            </View>
          ))}
        </View>
        <Text style={s.h2}>Receitas por espaço</Text>
        <View style={s.tableHead}>
          <Text style={{ flex: 3 }}>Espaço</Text>
          <Text style={{ flex: 1, textAlign: "right" }}>Reservas</Text>
          <Text style={{ flex: 1.5, textAlign: "right" }}>Recebido</Text>
        </View>
        {d.bySpace.map((r, i) => (
          <View key={i} style={s.tableRow}>
            <Text style={{ flex: 3 }}>{r.name}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{r.reservations}</Text>
            <Text style={{ flex: 1.5, textAlign: "right" }}>{r.received}</Text>
          </View>
        ))}
        <Text style={s.h2}>Pagamentos recebidos</Text>
        <View style={s.tableHead}>
          <Text style={{ flex: 1 }}>Data</Text>
          <Text style={{ flex: 1.2 }}>Reserva</Text>
          <Text style={{ flex: 2 }}>Espaço</Text>
          <Text style={{ flex: 2 }}>Cliente</Text>
          <Text style={{ flex: 1 }}>Forma</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Valor</Text>
        </View>
        {d.payments.length === 0 && <Text style={[s.label, { padding: 6 }]}>Nenhum pagamento no período.</Text>}
        {d.payments.map((p, i) => (
          <View key={i} style={s.tableRow} wrap={false}>
            <Text style={{ flex: 1 }}>{p.date}</Text>
            <Text style={{ flex: 1.2 }}>{p.code}</Text>
            <Text style={{ flex: 2 }}>{p.space}</Text>
            <Text style={{ flex: 2 }}>{p.customer}</Text>
            <Text style={{ flex: 1 }}>{p.method}</Text>
            <Text style={{ flex: 1.2, textAlign: "right" }}>{p.amount}</Text>
          </View>
        ))}
        <Text style={s.h2}>Despesas</Text>
        <View style={s.tableHead}>
          <Text style={{ flex: 1 }}>Data</Text>
          <Text style={{ flex: 3 }}>Descrição</Text>
          <Text style={{ flex: 1.5 }}>Categoria</Text>
          <Text style={{ flex: 2 }}>Espaço</Text>
          <Text style={{ flex: 1.2, textAlign: "right" }}>Valor</Text>
        </View>
        {d.expenses.length === 0 && <Text style={[s.label, { padding: 6 }]}>Nenhuma despesa no período.</Text>}
        {d.expenses.map((e, i) => (
          <View key={i} style={s.tableRow} wrap={false}>
            <Text style={{ flex: 1 }}>{e.date}</Text>
            <Text style={{ flex: 3 }}>{e.description}</Text>
            <Text style={{ flex: 1.5 }}>{e.category}</Text>
            <Text style={{ flex: 2 }}>{e.space}</Text>
            <Text style={{ flex: 1.2, textAlign: "right" }}>{e.amount}</Text>
          </View>
        ))}
        <Footer issued={d.issued} />
      </Page>
    </Document>
  );
}
