"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type Eleicao={id:number;nome:string;chapa:string;pergunta:string;status:"RASCUNHO"|"ABERTA"|"ENCERRADA"};
type UrnaCriada={id:number;nome:string;token:string};

export default function Urna({eleicao}:{eleicao:Eleicao|null}) {
  const [urna,setUrna]=useState<UrnaCriada|null>(null);
  const [erro,setErro]=useState("");
  const [ocupado,setOcupado]=useState(false);
  const [copiado,setCopiado]=useState(false);

  useEffect(()=>{
    const eleicaoId=eleicao?.id;if(!eleicaoId)return;
    const salvo=sessionStorage.getItem(`urna-publica:${eleicaoId}`);
    if(!salvo)return;
    try { const dados=JSON.parse(salvo) as UrnaCriada;if(dados.token)setUrna(dados); }
    catch { sessionStorage.removeItem(`urna-publica:${eleicaoId}`); }
  },[eleicao?.id]);

  const link=useMemo(()=>urna&&typeof window!=="undefined"?`${window.location.origin}/votar/${urna.token}`:"",[urna]);

  if(!eleicao) return <section className="cartao urna-gerenciador"><h1>Nenhuma eleição configurada</h1><p className="subtitulo">Crie uma eleição no painel antes de preparar a urna pública.</p></section>;
  if(eleicao.status!=="ABERTA") return <section className="cartao urna-gerenciador"><span className={`status ${eleicao.status}`}>{eleicao.status}</span><h1>{eleicao.status==="RASCUNHO"?"Abra a votação para gerar o link":"Esta votação foi encerrada"}</h1><p className="subtitulo">{eleicao.nome}</p><a className="botao" href="/admin">Voltar ao painel</a></section>;

  async function criarUrna(evento:FormEvent<HTMLFormElement>) {
    evento.preventDefault();setOcupado(true);setErro("");setCopiado(false);
    const fd=new FormData(evento.currentTarget);
    const resposta=await fetch("/api/urnas",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({nome:fd.get("nome")})});
    const corpo=await resposta.json().catch(()=>({}));setOcupado(false);
    if(!resposta.ok){setErro(corpo.erro||"Não foi possível criar a urna.");return;}
    const criada:UrnaCriada={id:corpo.id,nome:corpo.nome,token:corpo.token};
    setUrna(criada);sessionStorage.setItem(`urna-publica:${eleicao!.id}`,JSON.stringify(criada));
  }

  async function copiar() {
    if(!link)return;
    await navigator.clipboard.writeText(link);setCopiado(true);
    window.setTimeout(()=>setCopiado(false),2500);
  }

  function criarOutra() {
    sessionStorage.removeItem(`urna-publica:${eleicao!.id}`);setUrna(null);setCopiado(false);setErro("");
  }

  return <section className="cartao urna-gerenciador">
    <div className="urna-gerenciador-grid">
      <div>
        <span className="status ABERTA">VOTAÇÃO ABERTA</span>
        <h1>{urna?"Link da urna pronto":"Prepare uma urna pública"}</h1>
        <p className="subtitulo">{urna?"Abra este endereço no computador ou tablet que ficará com os alunos. O painel administrativo não aparecerá.":"Dê um nome a este computador. O sistema criará um endereço exclusivo e seguro para a votação."}</p>
        {erro&&<div className="alerta erro" role="alert">{erro}</div>}
        {!urna&&<form onSubmit={criarUrna} className="form-urna-link"><label className="rotulo" htmlFor="nome-urna">Nome da urna</label><input className="campo" id="nome-urna" name="nome" placeholder="Ex.: Urna 1 — Biblioteca" required maxLength={100}/><button className="botao botao-grande" disabled={ocupado}>{ocupado?"Criando…":"Gerar link da urna"}</button></form>}
        {urna&&<div className="link-urna"><p className="miudo">{urna.nome}</p><label className="rotulo" htmlFor="link-publico">Link público do aluno</label><input className="campo" id="link-publico" value={link} readOnly onFocus={evento=>evento.currentTarget.select()}/><div className="barra-acoes"><button className="botao" type="button" onClick={copiar}>{copiado?"Link copiado ✓":"Copiar link"}</button><a className="botao botao-secundario" href={link} target="_blank" rel="noopener noreferrer">Abrir tela do aluno</a><button className="botao botao-secundario" type="button" onClick={criarOutra}>Criar outra urna</button></div><p className="miudo">Guarde este link apenas nos equipamentos da votação. Cada urna possui um endereço aleatório próprio.</p></div>}
      </div>
    </div>
  </section>;
}
