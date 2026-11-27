import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { exigirUsuarioApi } from "@/lib/auth";
import { comTransacao, type Linha } from "@/lib/banco";
import { impedirOrigemExterna, jsonErro } from "@/lib/http";

const entrada = z.object({
  id: z.number().int().positive().optional(),
  nome: z.string().trim().min(3).max(160),
  chapa: z.string().trim().min(2).max(160),
  pergunta: z.string().trim().min(10).max(240)
});

const exclusao = z.object({ eleicaoId:z.number().int().positive() });

export async function POST(req: NextRequest) {
  const bloqueio = impedirOrigemExterna(req); if (bloqueio) return bloqueio;
  const usuario = await exigirUsuarioApi();
  if (!usuario) return jsonErro("Faça login novamente.", 401);
  const validacao = entrada.safeParse(await req.json().catch(() => null));
  if (!validacao.success) return jsonErro("Revise os dados da eleição.");
  let eleicaoIdSalva = 0;
  try {
    await comTransacao(async conexao => {
      let eleicaoId = validacao.data.id;
      if (eleicaoId) {
        const [linhas] = await conexao.execute<Linha<{status:string}>[]>("SELECT status FROM eleicoes WHERE id=? FOR UPDATE", [eleicaoId]);
        if (!linhas[0]) throw new Error("ELEICAO_AUSENTE");
        if (linhas[0].status !== "RASCUNHO") throw new Error("NAO_RASCUNHO");
        await conexao.execute("UPDATE eleicoes SET nome=?,chapa=?,pergunta=? WHERE id=?", [validacao.data.nome,validacao.data.chapa,validacao.data.pergunta,eleicaoId]);
      } else {
        const [pendentes] = await conexao.query<Linha<{id:number}>[]>("SELECT id FROM eleicoes WHERE status IN ('RASCUNHO','ABERTA') LIMIT 1 FOR UPDATE");
        if (pendentes[0]) throw new Error("ELEICAO_EM_ANDAMENTO");
        const [resultado] = await conexao.execute<import("mysql2").ResultSetHeader>("INSERT INTO eleicoes (nome,chapa,pergunta,criado_por) VALUES (?,?,?,?)", [validacao.data.nome,validacao.data.chapa,validacao.data.pergunta,usuario.id]);
        eleicaoId = resultado.insertId;
      }
      await conexao.execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'CONFIGUROU_ELEICAO',JSON_OBJECT('eleicao_id',?,'nome',?,'chapa',?))", [usuario.id,eleicaoId,validacao.data.nome,validacao.data.chapa]);
      eleicaoIdSalva = eleicaoId;
    });
  } catch (erro) {
    const codigo = erro instanceof Error ? erro.message : "";
    if (codigo === "ELEICAO_AUSENTE") return jsonErro("Eleição não encontrada.", 404);
    if (codigo === "NAO_RASCUNHO") return jsonErro("Uma eleição aberta ou encerrada não pode ser editada.", 409);
    if (codigo === "ELEICAO_EM_ANDAMENTO") return jsonErro("Conclua ou exclua a eleição atual antes de criar outra.", 409);
    throw erro;
  }
  return NextResponse.json({ ok:true, id:eleicaoIdSalva });
}

export async function DELETE(req: NextRequest) {
  const bloqueio = impedirOrigemExterna(req); if (bloqueio) return bloqueio;
  const usuario = await exigirUsuarioApi();
  if (!usuario) return jsonErro("Faça login novamente.", 401);
  const validacao = exclusao.safeParse(await req.json().catch(() => null));
  if (!validacao.success) return jsonErro("Eleição inválida.");
  try {
    await comTransacao(async conexao => {
      const [linhas] = await conexao.execute<Linha<{id:number;nome:string}>[]>("SELECT id,nome FROM eleicoes WHERE id=? FOR UPDATE", [validacao.data.eleicaoId]);
      const eleicao = linhas[0];
      if (!eleicao) throw new Error("ELEICAO_AUSENTE");
      await conexao.execute("DELETE FROM votos WHERE eleicao_id=?", [eleicao.id]);
      await conexao.execute("DELETE FROM credenciais_voto WHERE eleicao_id=?", [eleicao.id]);
      await conexao.execute("DELETE FROM urnas WHERE eleicao_id=?", [eleicao.id]);
      await conexao.execute("DELETE FROM auditoria WHERE JSON_UNQUOTE(JSON_EXTRACT(detalhes,'$.eleicao_id'))=?", [String(eleicao.id)]);
      await conexao.execute("DELETE FROM eleicoes WHERE id=?", [eleicao.id]);
      await conexao.execute("INSERT INTO auditoria (usuario_id,acao,detalhes) VALUES (?,'EXCLUIU_ELEICAO',JSON_OBJECT('eleicao_id_excluida',?,'nome',?))", [usuario.id,eleicao.id,eleicao.nome]);
    });
  } catch (erro) {
    if (erro instanceof Error && erro.message === "ELEICAO_AUSENTE") return jsonErro("Eleição não encontrada.", 404);
    throw erro;
  }
  return NextResponse.json({ ok:true });
}
