import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { ResultSetHeader } from "mysql2";
import { exigirUsuarioApi } from "@/lib/auth";
import { comTransacao, type Linha } from "@/lib/banco";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";
import { randomUUID } from "@/lib/seguranca";

const entrada=z.object({nome:z.string().trim().min(2).max(100)});

export async function POST(req:NextRequest) {
  const bloqueio=impedirOrigemExterna(req);if(bloqueio)return bloqueio;
  const usuario=await exigirUsuarioApi();if(!usuario)return jsonErro("Faça login novamente.",401);
  const validacao=entrada.safeParse(await req.json().catch(()=>null));if(!validacao.success)return jsonErro("Dê um nome a esta urna.");
  try {
    const id=await comTransacao(async conexao=>{
      const [eleicoes]=await conexao.query<Linha<{id:number;status:string}>[]>("SELECT id,status FROM eleicoes ORDER BY id DESC LIMIT 1 FOR UPDATE");
      const eleicao=eleicoes[0];if(!eleicao||eleicao.status!=="ABERTA")throw new Error("FECHADA");
      const identificador=randomUUID();
      const [resultado]=await conexao.execute<ResultSetHeader>("INSERT INTO urnas (eleicao_id,nome,identificador,aberta_por) VALUES (?,?,?,?)",[eleicao.id,validacao.data.nome,identificador,usuario.id]);
      await conexao.execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'ABRIU_URNA',JSON_OBJECT('eleicao_id',?,'urna_id',?,'nome',?))",[usuario.id,eleicao.id,resultado.insertId,validacao.data.nome]);
      return {id:resultado.insertId,identificador};
    });
    return NextResponse.json({id:id.id,nome:validacao.data.nome,token:id.identificador});
  } catch(e) {
    if(e instanceof Error&&e.message==="FECHADA")return jsonErro("A votação não está aberta.",409);
    if(e&&typeof e==="object"&&"code" in e&&e.code==="ER_DUP_ENTRY")return jsonErro("Já existe uma urna com esse nome. Use outro nome.",409);
    throw e;
  }
}
