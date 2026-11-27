import { banco, type Linha } from "@/lib/banco";
import VotacaoPublica from "./votacao-publica";

export const dynamic="force-dynamic";

type UrnaPublica={
  nome_urna:string;
  identificador:string;
  eleicao_id:number;
  nome:string;
  chapa:string;
  pergunta:string;
  status:"RASCUNHO"|"ABERTA"|"ENCERRADA";
};

export default async function PaginaVotacao({params}:{params:Promise<{identificador:string}>}) {
  const {identificador}=await params;
  const [linhas]=await banco().execute<Linha<UrnaPublica>[]>(
    `SELECT u.nome nome_urna,u.identificador,e.id eleicao_id,e.nome,e.chapa,e.pergunta,e.status
       FROM urnas u JOIN eleicoes e ON e.id=u.eleicao_id
      WHERE u.identificador=? LIMIT 1`,
    [identificador]
  );
  const urna=linhas[0];
  if(!urna)return <main className="pagina-publica"><section className="urna-publica-aviso"><span className="marca-icone" aria-hidden>V</span><h1>Urna não encontrada</h1><p>Confira se o endereço foi copiado por completo ou peça ajuda ao responsável.</p></section></main>;
  return <VotacaoPublica urna={{token:urna.identificador,nome:urna.nome_urna}} eleicao={{id:urna.eleicao_id,nome:urna.nome,chapa:urna.chapa,pergunta:urna.pergunta,status:urna.status}}/>;
}
