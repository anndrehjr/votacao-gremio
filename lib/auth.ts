import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { banco, type Linha } from "@/lib/banco";
import { hashToken, tokenAleatorio } from "@/lib/seguranca";

const COOKIE = "sessao_votacao";

export type UsuarioSessao = {
  id: number;
  nome: string;
  email: string;
  perfil: "DEV" | "PROFESSOR";
};

export async function criarSessao(usuarioId: number): Promise<void> {
  const token = tokenAleatorio();
  const expira = new Date(Date.now() + 12 * 60 * 60 * 1000);
  await banco().execute(
    "INSERT INTO sessoes_login (usuario_id, token_hash, expira_em) VALUES (?, ?, ?)",
    [usuarioId, hashToken(token), expira]
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expira
  });
}

export async function encerrarSessao(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await banco().execute("DELETE FROM sessoes_login WHERE token_hash = ?", [hashToken(token)]);
  jar.delete(COOKIE);
}

export async function usuarioAtual(): Promise<UsuarioSessao | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [linhas] = await banco().execute<Linha<UsuarioSessao & { expira_em: Date }>[]>(
    `SELECT u.id, u.nome, u.email, u.perfil, s.expira_em
       FROM sessoes_login s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.token_hash = ? AND s.expira_em > NOW(3) AND u.ativo = TRUE LIMIT 1`,
    [hashToken(token)]
  );
  return linhas[0] || null;
}

export async function exigirUsuario(): Promise<UsuarioSessao> {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/login");
  return usuario;
}

export async function exigirGestorEleicao(): Promise<UsuarioSessao> {
  return exigirUsuario();
}

export async function exigirDev(): Promise<UsuarioSessao> {
  const usuario = await exigirUsuario();
  if (usuario.perfil !== "DEV") redirect("/admin");
  return usuario;
}

export async function exigirUsuarioApi(): Promise<UsuarioSessao | null> {
  return usuarioAtual();
}
