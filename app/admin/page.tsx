import { exigirGestorEleicao } from "@/lib/auth";
import { banco, type Linha } from "@/lib/banco";
import { eleicaoAtual, eleicaoPorId, listarEleicoes, resumoEleicao } from "@/lib/dados";
import { Topo } from "@/components/Topo";
import PainelAdmin from "./painel-admin";

export const dynamic = "force-dynamic";

type UsuarioPainel = { id:number; nome:string; email:string; perfil:"DEV"|"PROFESSOR"; ativo:number };

export default async function Admin({ searchParams }: { searchParams:Promise<{eleicao?:string;nova?:string}> }) {
  const usuario = await exigirGestorEleicao();
  const parametros = await searchParams;
  const idSelecionado = Number(parametros.eleicao);
  const eleicao = parametros.nova === "1"
    ? null
    : Number.isInteger(idSelecionado) && idSelecionado > 0
      ? await eleicaoPorId(idSelecionado)
      : await eleicaoAtual();
  const eleicoes = await listarEleicoes();
  const resumo = eleicao ? await resumoEleicao(eleicao.id) : null;
  const usuarios = usuario.perfil === "DEV"
    ? (await banco().query<Linha<UsuarioPainel>[]>("SELECT id,nome,email,perfil,ativo FROM usuarios ORDER BY nome,email"))[0]
    : [];
  return (
    <main className="pagina painel">
      <Topo usuario={usuario} />
      <section className="hero">
        <p className="sobretitulo">PAINEL DE GESTÃO</p>
        <span className={`status ${eleicao?.status || ""}`}>{eleicao?.status || "SEM ELEIÇÃO"}</span>
        <h1 style={{ marginTop:16 }}>{eleicao?.nome || "Prepare a eleição do Grêmio"}</h1>
        <p className="subtitulo">Configure a chapa, gere códigos anônimos e acompanhe todas as urnas em um só lugar.</p>
      </section>
      <PainelAdmin
        usuarioAtualId={usuario.id}
        podeGerenciarAcessos={usuario.perfil === "DEV"}
        eleicao={eleicao ? { ...eleicao, abre_em: eleicao.abre_em?.toISOString() || null, encerra_em: eleicao.encerra_em?.toISOString() || null } : null}
        eleicoes={eleicoes.map(item=>({ ...item, abre_em:item.abre_em?.toISOString()||null, encerra_em:item.encerra_em?.toISOString()||null }))}
        resumo={resumo}
        usuarios={usuarios.map(item=>({...item,ativo:Boolean(item.ativo)}))}
      />
    </main>
  );
}
