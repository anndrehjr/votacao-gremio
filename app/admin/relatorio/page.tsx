import { redirect } from "next/navigation";
import { exigirGestorEleicao } from "@/lib/auth";
import { banco, type Linha } from "@/lib/banco";
import { eleicaoPorId, resumoEleicao } from "@/lib/dados";
import { Topo } from "@/components/Topo";

export const dynamic="force-dynamic";

type Urna={nome:string;sim:number;nao:number;branco:number;total:number;aberta_em:Date;ultima_atividade_em:Date};
type Voto={recibo:string;registrado_em:Date;urna:string};
const data=(valor:Date|null)=>valor?new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"medium",timeZone:"America/Sao_Paulo"}).format(new Date(valor)):"—";

export default async function Relatorio({searchParams}:{searchParams:Promise<{eleicao?:string}>}) {
  const usuario=await exigirGestorEleicao();const parametros=await searchParams;const eleicaoId=Number(parametros.eleicao);const eleicao=Number.isInteger(eleicaoId)&&eleicaoId>0?await eleicaoPorId(eleicaoId):null;if(!eleicao||eleicao.status!=="ENCERRADA")redirect("/admin");
  const resumo=await resumoEleicao(eleicao.id);
  const [urnas]=await banco().execute<Linha<Urna>[]>(`SELECT u.nome,u.aberta_em,u.ultima_atividade_em,COALESCE(SUM(v.opcao='SIM'),0) sim,COALESCE(SUM(v.opcao='NAO'),0) nao,COALESCE(SUM(v.opcao='BRANCO'),0) branco,COUNT(v.id) total FROM urnas u LEFT JOIN votos v ON v.urna_id=u.id WHERE u.eleicao_id=? GROUP BY u.id,u.nome,u.aberta_em,u.ultima_atividade_em ORDER BY u.nome`,[eleicao.id]);
  const [votos]=await banco().execute<Linha<Voto>[]>(`SELECT v.recibo,v.registrado_em,u.nome urna FROM votos v JOIN urnas u ON u.id=v.urna_id WHERE v.eleicao_id=? ORDER BY v.registrado_em,v.id`,[eleicao.id]);
  const simPct=resumo.total?((resumo.sim/resumo.total)*100).toFixed(1):"0,0";const naoPct=resumo.total?((resumo.nao/resumo.total)*100).toFixed(1):"0,0";const brancoPct=resumo.total?((resumo.branco/resumo.total)*100).toFixed(1):"0,0";
  return <main className="pagina painel"><Topo usuario={usuario}/><section className="cartao">
    <div className="barra-acoes nao-imprimir" style={{justifyContent:"flex-end"}}><a className="botao botao-secundario" href={`/admin?eleicao=${eleicao.id}`}>Voltar ao painel</a><span className="miudo">Use Ctrl+P para imprimir</span><a className="botao" href={`/api/admin/relatorio.csv?eleicao=${eleicao.id}`}>Baixar CSV</a></div>
    <p className="miudo">RELATÓRIO CONSOLIDADO • RESULTADO FINAL</p><h1>{eleicao.nome}</h1><p className="subtitulo">Chapa: <strong>{eleicao.chapa}</strong><br/>Abertura: {data(eleicao.abre_em)} • Encerramento: {data(eleicao.encerra_em)}</p>
    <div className="grade grade-4" style={{margin:"28px 0"}}><div className="metrica"><span>SIM</span><strong>{resumo.sim}</strong><small>{simPct}% dos votos</small></div><div className="metrica"><span>NÃO</span><strong>{resumo.nao}</strong><small>{naoPct}% dos votos</small></div><div className="metrica"><span>BRANCO</span><strong>{resumo.branco}</strong><small>{brancoPct}% dos votos</small></div><div className="metrica"><span>Total</span><strong>{resumo.total}</strong><small>{resumo.urnas} urna(s)</small></div></div>
    <p className="miudo">Credenciais emitidas: {resumo.codigos_total} • utilizadas: {resumo.codigos_usados} • não utilizadas: {resumo.codigos_total-resumo.codigos_usados}. O total de credenciais utilizadas deve ser igual ao total de votos.</p>
    <div className="separador"/><h2>Total por urna</h2><div className="tabela-wrap"><table><thead><tr><th>Urna</th><th>SIM</th><th>NÃO</th><th>BRANCO</th><th>Total</th><th>Última atividade</th></tr></thead><tbody>{urnas.map(u=><tr key={u.nome}><td>{u.nome}</td><td>{u.sim}</td><td>{u.nao}</td><td>{u.branco}</td><td>{u.total}</td><td>{data(u.ultima_atividade_em)}</td></tr>)}</tbody></table></div>
    <div className="separador"/><h2>Recibos incluídos</h2><p className="miudo">A opção de cada recibo não é exibida para preservar o sigilo do voto.</p><div className="tabela-wrap"><table><thead><tr><th>Recibo</th><th>Urna</th><th>Registrado em</th></tr></thead><tbody>{votos.map(v=><tr key={v.recibo}><td className="codigo" style={{fontSize:14}}>{v.recibo}</td><td>{v.urna}</td><td>{data(v.registrado_em)}</td></tr>)}</tbody></table></div>
    <div className="separador"/><p className="miudo">Gerado em {data(new Date())}. Relatório administrativo; confira a correspondência entre votos e credenciais utilizadas antes de homologar.</p>
  </section></main>;
}
