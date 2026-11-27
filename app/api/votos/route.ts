import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { comTransacao, type Linha } from "@/lib/banco";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";
import { hashCodigo, normalizarCodigo, recibo } from "@/lib/seguranca";
import { limitado, limparLimite } from "@/lib/limite";

const entrada=z.object({urnaToken:z.string().uuid(),codigo:z.string().regex(/^\d{5}$/),opcao:z.enum(["SIM","NAO","BRANCO"])});

export async function POST(req:NextRequest) {
  const bloqueio=impedirOrigemExterna(req);if(bloqueio)return bloqueio;
  const validacao=entrada.safeParse(await req.json().catch(()=>null));if(!validacao.success)return jsonErro("Dados do voto inválidos.");
  const ip=req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"local";
  const chaveLimite=`voto:${ip}:${validacao.data.urnaToken}`;
  if(limitado(chaveLimite,5,60_000))return jsonErro("Muitas tentativas inválidas nesta urna. Aguarde um minuto.",429);
  if(!/^\d{5}$/.test(normalizarCodigo(validacao.data.codigo)))return jsonErro("Credencial inválida.");
  const novoRecibo=recibo();
  try {
    await comTransacao(async conexao=>{
      const [urnas]=await conexao.execute<Linha<{urna_id:number;eleicao_id:number;status:string}>[]>(
        `SELECT u.id urna_id,u.eleicao_id,e.status FROM urnas u JOIN eleicoes e ON e.id=u.eleicao_id WHERE u.identificador=? FOR UPDATE`,[validacao.data.urnaToken]
      );
      const urna=urnas[0];if(!urna)throw new Error("URNA_INVALIDA");if(urna.status!=="ABERTA")throw new Error("FECHADA");
      const [credenciais]=await conexao.execute<Linha<{id:number;utilizado:number}>[]>(
        "SELECT id,utilizado FROM credenciais_voto WHERE eleicao_id=? AND codigo_hash=? FOR UPDATE",[urna.eleicao_id,hashCodigo(validacao.data.codigo)]
      );
      const credencial=credenciais[0];if(!credencial)throw new Error("CODIGO_INVALIDO");if(credencial.utilizado)throw new Error("CODIGO_USADO");
      await conexao.execute("INSERT INTO votos (eleicao_id,urna_id,opcao,recibo) VALUES (?,?,?,?)",[urna.eleicao_id,urna.urna_id,validacao.data.opcao,novoRecibo]);
      // A credencial é marcada como usada sem guardar voto, urna, usuário ou horário.
      await conexao.execute("UPDATE credenciais_voto SET utilizado=TRUE WHERE id=?",[credencial.id]);
      await conexao.execute("UPDATE urnas SET ultima_atividade_em=NOW(3) WHERE id=?",[urna.urna_id]);
    });
    limparLimite(chaveLimite);
  } catch(e) {
    const codigo=e instanceof Error?e.message:"";
    if(codigo==="CODIGO_INVALIDO")return jsonErro("Credencial não reconhecida.",400);
    if(codigo==="CODIGO_USADO")return jsonErro("Esta credencial já foi utilizada.",409);
    if(codigo==="FECHADA")return jsonErro("A votação foi encerrada.",409);
    if(codigo==="URNA_INVALIDA")return jsonErro("Urna inválida. Reabra esta urna.",404);
    throw e;
  }
  return NextResponse.json({recibo:novoRecibo,registradoEm:new Date().toISOString()});
}
