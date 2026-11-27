import { exigirUsuarioApi } from "@/lib/auth";
import { banco, type Linha } from "@/lib/banco";
import { eleicaoPorId } from "@/lib/dados";
import { jsonErro } from "@/lib/http";

type LinhaCsv={recibo:string;urna:string;registrado_em:Date};
const celula=(valor:unknown)=>`"${String(valor??"").replaceAll('"','""')}"`;

export async function GET(req:Request) {
  const usuario=await exigirUsuarioApi();if(!usuario)return jsonErro("Faça login novamente.",401);
  const eleicaoId=Number(new URL(req.url).searchParams.get("eleicao"));
  const eleicao=Number.isInteger(eleicaoId)&&eleicaoId>0?await eleicaoPorId(eleicaoId):null;if(!eleicao||eleicao.status!=="ENCERRADA")return jsonErro("O relatório só é liberado após o encerramento.",409);
  const [linhas]=await banco().execute<Linha<LinhaCsv>[]>(`SELECT v.recibo,u.nome urna,v.registrado_em FROM votos v JOIN urnas u ON u.id=v.urna_id WHERE v.eleicao_id=? ORDER BY v.registrado_em,v.id`,[eleicao.id]);
  const conteudo=["recibo;urna;registrado_em",...linhas.map(l=>[l.recibo,l.urna,new Date(l.registrado_em).toISOString()].map(celula).join(";"))].join("\r\n");
  return new Response(`\uFEFF${conteudo}`,{headers:{"Content-Type":"text/csv; charset=utf-8","Content-Disposition":`attachment; filename="relatorio-eleicao-${eleicao.id}.csv"`,"Cache-Control":"no-store"}});
}
