import { exigirUsuario } from "@/lib/auth";
import { eleicaoAtual } from "@/lib/dados";
import { Topo } from "@/components/Topo";
import Urna from "./urna";

export const dynamic="force-dynamic";

export default async function PaginaUrna() {
  const usuario=await exigirUsuario(); const eleicao=await eleicaoAtual();
  return <main className="pagina painel"><Topo usuario={usuario}/><Urna eleicao={eleicao ? {id:eleicao.id,nome:eleicao.nome,chapa:eleicao.chapa,pergunta:eleicao.pergunta,status:eleicao.status}:null}/></main>;
}
