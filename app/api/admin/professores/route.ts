import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { exigirUsuarioApi } from "@/lib/auth";
import { banco } from "@/lib/banco";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";

const entrada=z.object({nome:z.string().trim().min(2).max(120),email:z.string().email().max(190),senha:z.string().min(12).max(200),perfil:z.enum(["DEV","PROFESSOR"])});
const edicao=z.object({id:z.number().int().positive(),nome:z.string().trim().min(2).max(120),email:z.string().email().max(190),perfil:z.enum(["DEV","PROFESSOR"]),ativo:z.boolean(),senha:z.string().min(12).max(200).optional()});

export async function POST(req:NextRequest) {
  const bloqueio=impedirOrigemExterna(req); if(bloqueio) return bloqueio;
  const usuario=await exigirUsuarioApi(); if(!usuario || usuario.perfil!=="DEV") return jsonErro("Apenas o nível DEV pode gerenciar acessos.",403);
  const validacao=entrada.safeParse(await req.json().catch(()=>null)); if(!validacao.success) return jsonErro("Informe nome, e-mail e senha com ao menos 12 caracteres.");
  const senhaHash=await bcrypt.hash(validacao.data.senha,12);
  try {
    await banco().execute("INSERT INTO usuarios (nome,email,senha_hash,perfil) VALUES (?,?,?,?)",[validacao.data.nome,validacao.data.email.toLowerCase(),senhaHash,validacao.data.perfil]);
  } catch(e) {
    if(e && typeof e==="object" && "code" in e && e.code==="ER_DUP_ENTRY") return jsonErro("Já existe um usuário com esse e-mail.",409);
    throw e;
  }
  await banco().execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'CRIOU_ACESSO',JSON_OBJECT('email',?,'perfil',?))",[usuario.id,validacao.data.email.toLowerCase(),validacao.data.perfil]);
  return NextResponse.json({ok:true});
}

export async function PATCH(req:NextRequest) {
  const bloqueio=impedirOrigemExterna(req); if(bloqueio) return bloqueio;
  const usuario=await exigirUsuarioApi(); if(!usuario || usuario.perfil!=="DEV") return jsonErro("Apenas o nível DEV pode gerenciar acessos.",403);
  const validacao=edicao.safeParse(await req.json().catch(()=>null)); if(!validacao.success) return jsonErro("Revise os dados do acesso. Senhas novas devem ter ao menos 12 caracteres.");
  if(validacao.data.id===usuario.id && (!validacao.data.ativo || validacao.data.perfil!=="DEV")) return jsonErro("Você não pode desativar ou remover o nível DEV da própria conta.",409);
  const parametros:(string|number|boolean)[]=[validacao.data.nome,validacao.data.email.toLowerCase(),validacao.data.perfil,validacao.data.ativo];
  let sql="UPDATE usuarios SET nome=?,email=?,perfil=?,ativo=?";
  if(validacao.data.senha){sql+=",senha_hash=?";parametros.push(await bcrypt.hash(validacao.data.senha,12));}
  sql+=" WHERE id=?";parametros.push(validacao.data.id);
  try { await banco().execute(sql,parametros); }
  catch(e) { if(e&&typeof e==="object"&&"code" in e&&e.code==="ER_DUP_ENTRY") return jsonErro("Já existe um usuário com esse e-mail.",409); throw e; }
  if(!validacao.data.ativo) await banco().execute("DELETE FROM sessoes_login WHERE usuario_id=?",[validacao.data.id]);
  await banco().execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'EDITOU_ACESSO',JSON_OBJECT('usuario_editado',?,'email',?,'perfil',?,'ativo',?))",[usuario.id,validacao.data.id,validacao.data.email.toLowerCase(),validacao.data.perfil,validacao.data.ativo]);
  return NextResponse.json({ok:true});
}
