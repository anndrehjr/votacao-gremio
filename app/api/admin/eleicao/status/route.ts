import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { exigirUsuarioApi } from "@/lib/auth";
import { comTransacao, type Linha } from "@/lib/banco";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";

const entrada = z.object({ eleicaoId:z.number().int().positive(), status:z.enum(["ABERTA","ENCERRADA"]) });

export async function POST(req:NextRequest) {
  const bloqueio=impedirOrigemExterna(req); if(bloqueio) return bloqueio;
  const usuario=await exigirUsuarioApi(); if(!usuario) return jsonErro("Faça login novamente.",401);
  const validacao=entrada.safeParse(await req.json().catch(()=>null)); if(!validacao.success) return jsonErro("Estado inválido.");
  try {
    await comTransacao(async conexao=>{
      const [linhas]=await conexao.query<Linha<{id:number;status:string}>[]>("SELECT id,status FROM eleicoes WHERE id=? FOR UPDATE",[validacao.data.eleicaoId]);
      const eleicao=linhas[0]; if(!eleicao) throw new Error("ELEICAO_AUSENTE");
      if(validacao.data.status==="ABERTA") {
        if(eleicao.status!=="RASCUNHO") throw new Error("TRANSICAO_INVALIDA");
        const [contagem]=await conexao.execute<Linha<{total:number}>[]>("SELECT COUNT(*) total FROM credenciais_voto WHERE eleicao_id=?",[eleicao.id]);
        if(!contagem[0].total) throw new Error("SEM_CODIGOS");
        await conexao.execute("UPDATE eleicoes SET status='ABERTA',abre_em=NOW(3) WHERE id=?",[eleicao.id]);
        await conexao.execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'ABRIU_ELEICAO',JSON_OBJECT('eleicao_id',?))",[usuario.id,eleicao.id]);
      } else {
        if(eleicao.status!=="ABERTA") throw new Error("TRANSICAO_INVALIDA");
        await conexao.execute("UPDATE eleicoes SET status='ENCERRADA',encerra_em=NOW(3) WHERE id=?",[eleicao.id]);
        await conexao.execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'ENCERROU_ELEICAO',JSON_OBJECT('eleicao_id',?))",[usuario.id,eleicao.id]);
      }
    });
  } catch(e) {
    const codigo=e instanceof Error?e.message:"";
    if(codigo==="SEM_CODIGOS") return jsonErro("Gere ao menos um código antes de abrir.",409);
    if(codigo==="TRANSICAO_INVALIDA") return jsonErro("A eleição mudou de estado. Atualize a página.",409);
    if(codigo==="ELEICAO_AUSENTE") return jsonErro("Configure a eleição primeiro.",404);
    throw e;
  }
  return NextResponse.json({ok:true});
}
