import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { banco, type Linha } from "@/lib/banco";
import { criarSessao } from "@/lib/auth";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";
import { limitado, limparLimite } from "@/lib/limite";

const entrada = z.object({ email: z.string().email().max(190), senha: z.string().min(8).max(200) });

export async function POST(req: NextRequest) {
  const bloqueio = impedirOrigemExterna(req); if (bloqueio) return bloqueio;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const chave = `login:${ip}`;
  if (limitado(chave, 8, 15 * 60_000)) return jsonErro("Muitas tentativas. Aguarde alguns minutos.", 429);
  const validacao = entrada.safeParse(await req.json().catch(() => null));
  if (!validacao.success) return jsonErro("E-mail ou senha inválidos.");
  const [linhas] = await banco().execute<Linha<{ id:number; senha_hash:string; perfil:"DEV"|"PROFESSOR" }>[]>(
    "SELECT id, senha_hash, perfil FROM usuarios WHERE email = ? AND ativo = TRUE LIMIT 1",
    [validacao.data.email.trim().toLowerCase()]
  );
  const usuario = linhas[0];
  if (!usuario || !(await bcrypt.compare(validacao.data.senha, usuario.senha_hash))) return jsonErro("E-mail ou senha incorretos.", 401);
  limparLimite(chave);
  await criarSessao(usuario.id);
  await banco().execute("INSERT INTO auditoria (usuario_id, acao) VALUES (?, 'LOGIN')", [usuario.id]);
  return NextResponse.json({ destino: "/admin" });
}
