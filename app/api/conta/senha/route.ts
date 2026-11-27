import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { criarSessao, exigirUsuarioApi } from "@/lib/auth";
import { banco, comTransacao, type Linha } from "@/lib/banco";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";

const entrada=z.object({senhaAtual:z.string().min(12).max(200),novaSenha:z.string().min(12).max(200)});

export async function POST(req:NextRequest) {
  const bloqueio=impedirOrigemExterna(req);if(bloqueio)return bloqueio;
  const usuario=await exigirUsuarioApi();if(!usuario)return jsonErro("Faça login novamente.",401);
  const validacao=entrada.safeParse(await req.json().catch(()=>null));if(!validacao.success)return jsonErro("A nova senha precisa ter ao menos 12 caracteres.");
  const [linhas]=await banco().execute<Linha<{senha_hash:string}>[]>("SELECT senha_hash FROM usuarios WHERE id=?",[usuario.id]);
  if(!linhas[0]||!(await bcrypt.compare(validacao.data.senhaAtual,linhas[0].senha_hash)))return jsonErro("A senha atual está incorreta.",401);
  if(await bcrypt.compare(validacao.data.novaSenha,linhas[0].senha_hash))return jsonErro("Escolha uma senha diferente da atual.");
  const novoHash=await bcrypt.hash(validacao.data.novaSenha,12);
  await comTransacao(async conexao=>{
    await conexao.execute("UPDATE usuarios SET senha_hash=? WHERE id=?",[novoHash,usuario.id]);
    await conexao.execute("DELETE FROM sessoes_login WHERE usuario_id=?",[usuario.id]);
    await conexao.execute("INSERT INTO auditoria (usuario_id,acao) VALUES (?,'ALTEROU_SENHA')",[usuario.id]);
  });
  await criarSessao(usuario.id);
  return NextResponse.json({ok:true});
}
