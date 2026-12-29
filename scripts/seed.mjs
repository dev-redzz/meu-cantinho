import pg from "pg";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL;
const local = /localhost|127\.0\.0\.1|\.railway\.internal/.test(url) || process.env.DATABASE_SSL === "false";
const pool = new pg.Pool({ connectionString: url, ssl: local ? undefined : { rejectUnauthorized: false } });

const plans = [
  {
    slug: "inicial", name: "Inicial", price: 4990, maxSpaces: 2, maxStaff: 0, sort: 1,
    description: "Para quem está começando com um ou dois espaços.",
    features: { reports: false, contracts: false, publicPage: false, staff: false, advancedReports: false, whatsapp: false, featured: false },
  },
  {
    slug: "profissional", name: "Profissional", price: 9990, maxSpaces: 10, maxStaff: 0, sort: 2,
    description: "Para quem aluga com frequência: financeiro completo, contratos e página própria.",
    features: { reports: true, contracts: true, publicPage: true, staff: false, advancedReports: false, whatsapp: true, featured: false },
  },
  {
    slug: "empresarial", name: "Empresarial", price: 19990, maxSpaces: null, maxStaff: 10, sort: 3,
    description: "Para quem tem vários espaços: equipe, destaque no catálogo e planilhas.",
    features: { reports: true, contracts: true, publicPage: true, staff: true, advancedReports: true, whatsapp: true, featured: true },
  },
];

for (const p of plans) {
  await pool.query(
    `INSERT INTO plans (slug, name, description, price_cents, max_spaces, max_staff, features, sort_order)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (slug) DO NOTHING`,
    [p.slug, p.name, p.description, p.price, p.maxSpaces, p.maxStaff, JSON.stringify(p.features), p.sort],
  );
}

const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";
if (email && password) {
  if (password.length < 8) {
    console.warn("ADMIN_PASSWORD precisa ter ao menos 8 caracteres; administrador não criado.");
  } else {
    const { rowCount } = await pool.query("SELECT 1 FROM users WHERE email = $1", [email]);
    if (!rowCount) {
      const hash = await bcrypt.hash(password, 12);
      await pool.query(
        "INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,'superadmin')",
        [process.env.ADMIN_NAME || "Administrador", email, hash],
      );
      console.log(`Administrador geral criado: ${email}`);
    }
  }
}
console.log("Seed concluído");
await pool.end();
