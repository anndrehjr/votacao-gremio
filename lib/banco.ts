import mysql, { type Pool, type PoolConnection, type RowDataPacket } from "mysql2/promise";

let poolGlobal: Pool | undefined;

export function banco(): Pool {
  if (poolGlobal) return poolGlobal;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL nao configurada");
  poolGlobal = mysql.createPool({
    uri: url,
    connectionLimit: 10,
    timezone: "local",
    charset: "utf8mb4",
    enableKeepAlive: true
  });
  return poolGlobal;
}

export async function comTransacao<T>(acao: (conexao: PoolConnection) => Promise<T>): Promise<T> {
  const conexao = await banco().getConnection();
  try {
    await conexao.beginTransaction();
    const resultado = await acao(conexao);
    await conexao.commit();
    return resultado;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

export type Linha<T> = T & RowDataPacket;
