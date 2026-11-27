import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL nao configurada");

const arquivo = path.join(path.dirname(fileURLToPath(import.meta.url)), "schema.sql");
const sql = await fs.readFile(arquivo, "utf8");
const conexao = await mysql.createConnection({ uri: url, multipleStatements: true });

try {
  await conexao.query(sql);
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const senha = process.env.ADMIN_PASSWORD || "";
  if (!email || senha.length < 12) {
    throw new Error("ADMIN_EMAIL e ADMIN_PASSWORD (minimo 12 caracteres) sao obrigatorios");
  }
  const senhaHash = await bcrypt.hash(senha, 12);
  await conexao.execute(
    `INSERT INTO usuarios (nome, email, senha_hash, perfil)
     VALUES ('Desenvolvedor', ?, ?, 'DEV')
     ON DUPLICATE KEY UPDATE ativo = TRUE, perfil = 'DEV'`,
    [email, senhaHash]
  );
  console.log("Banco preparado com sucesso.");
} finally {
  await conexao.end();
}
