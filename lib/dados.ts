import { banco, type Linha } from "@/lib/banco";

export type Eleicao = {
  id: number;
  nome: string;
  chapa: string;
  pergunta: string;
  status: "RASCUNHO" | "ABERTA" | "ENCERRADA";
  abre_em: Date | null;
  encerra_em: Date | null;
};

export async function eleicaoAtual(): Promise<Eleicao | null> {
  const [linhas] = await banco().query<Linha<Eleicao>[]>(
    "SELECT id, nome, chapa, pergunta, status, abre_em, encerra_em FROM eleicoes ORDER BY id DESC LIMIT 1"
  );
  return linhas[0] || null;
}

export async function eleicaoPorId(id: number): Promise<Eleicao | null> {
  const [linhas] = await banco().execute<Linha<Eleicao>[]>(
    "SELECT id, nome, chapa, pergunta, status, abre_em, encerra_em FROM eleicoes WHERE id = ? LIMIT 1",
    [id]
  );
  return linhas[0] || null;
}

export async function listarEleicoes(): Promise<Eleicao[]> {
  const [linhas] = await banco().query<Linha<Eleicao>[]>(
    "SELECT id, nome, chapa, pergunta, status, abre_em, encerra_em FROM eleicoes ORDER BY id DESC"
  );
  return linhas;
}

export type Resumo = {
  sim: number;
  nao: number;
  branco: number;
  total: number;
  codigos_total: number;
  codigos_usados: number;
  urnas: number;
};

export async function resumoEleicao(eleicaoId: number): Promise<Resumo> {
  const [votos] = await banco().execute<Linha<{ sim: number; nao: number; branco: number; total: number }>[]>(
    `SELECT COALESCE(SUM(opcao='SIM'),0) sim, COALESCE(SUM(opcao='NAO'),0) nao, COALESCE(SUM(opcao='BRANCO'),0) branco, COUNT(*) total
       FROM votos WHERE eleicao_id = ?`,
    [eleicaoId]
  );
  const [codigos] = await banco().execute<Linha<{ codigos_total: number; codigos_usados: number }>[]>(
    `SELECT COUNT(*) codigos_total, COALESCE(SUM(utilizado),0) codigos_usados
       FROM credenciais_voto WHERE eleicao_id = ?`,
    [eleicaoId]
  );
  const [urnas] = await banco().execute<Linha<{ urnas: number }>[]>(
    "SELECT COUNT(*) urnas FROM urnas WHERE eleicao_id = ?",
    [eleicaoId]
  );
  return { ...votos[0], ...codigos[0], ...urnas[0] };
}
