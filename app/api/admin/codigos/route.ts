import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { exigirUsuarioApi } from "@/lib/auth";
import { comTransacao, type Linha } from "@/lib/banco";
import { codigoHumano, hashCodigo, randomUUID } from "@/lib/seguranca";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";

const entrada=z.object({eleicaoId:z.number().int().positive(),quantidade:z.number().int().min(1).max(1000)});

function ehDuplicata(erro:unknown):boolean {
  return typeof erro === "object" && erro !== null && "code" in erro && (erro as {code?:unknown}).code === "ER_DUP_ENTRY";
}

export async function POST(req:NextRequest) {
  const bloqueio=impedirOrigemExterna(req); if(bloqueio) return bloqueio;
  const usuario=await exigirUsuarioApi(); if(!usuario) return jsonErro("Faça login novamente.",401);
  const validacao=entrada.safeParse(await req.json().catch(()=>null)); if(!validacao.success) return jsonErro("Quantidade inválida.");
  const lista:string[]=[]; const lote=randomUUID();
  try {
    await comTransacao(async conexao=>{
      const [linhas]=await conexao.query<Linha<{id:number;status:string}>[]>("SELECT id,status FROM eleicoes WHERE id=? FOR UPDATE",[validacao.data.eleicaoId]);
      const eleicao=linhas[0]; if(!eleicao || eleicao.status!=="RASCUNHO") throw new Error("NAO_RASCUNHO");
      let tentativas=0;
      while(lista.length<validacao.data.quantidade && tentativas<validacao.data.quantidade*200) {
        tentativas++;
        const codigo=codigoHumano();
        try {
          await conexao.execute("INSERT INTO credenciais_voto (eleicao_id,codigo_hash,lote) VALUES (?,?,?)",[eleicao.id,hashCodigo(codigo),lote]);
          lista.push(codigo);
        } catch(erro) {
          if(!ehDuplicata(erro)) throw erro;
        }
      }
      if(lista.length!==validacao.data.quantidade) throw new Error("LIMITE_CODIGOS");
      await conexao.execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'GEROU_CODIGOS',JSON_OBJECT('eleicao_id',?,'quantidade',?,'lote',?))",[usuario.id,eleicao.id,lista.length,lote]);
    });
  } catch(e) {
    if(e instanceof Error && e.message==="NAO_RASCUNHO") return jsonErro("Os códigos só podem ser gerados antes da abertura.",409);
    if(e instanceof Error && e.message==="LIMITE_CODIGOS") return jsonErro("Não foi possível reservar códigos suficientes. Tente uma quantidade menor.",409);
    throw e;
  }
  return NextResponse.json({codigos:lista,lote});
}
