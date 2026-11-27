"use client";

import { FormEvent, useEffect, useState } from "react";

type Etapa="CODIGO"|"ESCOLHA"|"CONFIRMAR"|"RECIBO";
type Opcao="SIM"|"NAO"|"BRANCO";
type Eleicao={id:number;nome:string;chapa:string;pergunta:string;status:"RASCUNHO"|"ABERTA"|"ENCERRADA"};

export default function VotacaoPublica({urna,eleicao}:{urna:{token:string;nome:string};eleicao:Eleicao}) {
  const [etapa,setEtapa]=useState<Etapa>("CODIGO");
  const [codigo,setCodigo]=useState("");
  const [opcao,setOpcao]=useState<Opcao|null>(null);
  const [recibo,setRecibo]=useState("");
  const [erro,setErro]=useState("");
  const [ocupado,setOcupado]=useState(false);

  useEffect(()=>{
    if(etapa!=="RECIBO")return;
    const temporizador=window.setTimeout(()=>{
      setCodigo("");setOpcao(null);setRecibo("");setErro("");setEtapa("CODIGO");
    },4500);
    return ()=>window.clearTimeout(temporizador);
  },[etapa]);

  if(eleicao.status!=="ABERTA")return <main className="pagina-publica"><section className="urna-publica-aviso"><span className={`status ${eleicao.status}`}>{eleicao.status}</span><h1>{eleicao.status==="RASCUNHO"?"A votação ainda não começou":"A votação foi encerrada"}</h1><p>{eleicao.nome}</p></section></main>;

  function aceitarCodigo(evento?:FormEvent<HTMLFormElement>){
    evento?.preventDefault();
    if(!/^\d{5}$/.test(codigo)){setErro("Confira o código de 5 dígitos.");return;}
    setErro("");setEtapa("ESCOLHA");
  }

  function escolher(novaOpcao:Opcao){
    if(etapa!=="ESCOLHA"&&etapa!=="CONFIRMAR")return;
    setOpcao(novaOpcao);setErro("");setEtapa("CONFIRMAR");
  }

  function anular(){
    if(ocupado||etapa==="RECIBO")return;
    setErro("");
    if(etapa==="CODIGO"){setCodigo("");return;}
    setOpcao(null);setEtapa("ESCOLHA");
  }

  async function votar(){
    if(!opcao)return;setOcupado(true);setErro("");
    const resposta=await fetch("/api/votos",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({urnaToken:urna.token,codigo,opcao})});
    const corpo=await resposta.json().catch(()=>({}));setOcupado(false);
    if(!resposta.ok){setErro(corpo.erro||"Não foi possível registrar o voto.");if(resposta.status===409){setEtapa("CODIGO");setCodigo("");setOpcao(null);}return;}
    setRecibo(corpo.recibo);setCodigo("");setOpcao(null);setEtapa("RECIBO");
  }

  function confirmar(){
    if(etapa==="CODIGO"){aceitarCodigo();return;}
    if(etapa==="CONFIRMAR")void votar();
  }

  return <main className="pagina-publica">
    <header className="topo-publico"><span className="marca-icone" aria-hidden>V</span><span><strong>Votação Escolar</strong><small>{urna.nome}</small></span><span className="status ABERTA">URNA ATIVA</span></header>
    <section className="urna-maquina" aria-label="Urna eletrônica escolar">
      <div className="urna-frente">
        <div className="visor-moldura">
          <div className="visor-urna">
            <div className="visor-cabecalho"><span>VOTAÇÃO DO GRÊMIO</span><span>VOTO SECRETO</span></div>
            <div className="visor-eleicao"><p>{eleicao.nome}</p><strong>Chapa: {eleicao.chapa}</strong></div>
            {erro&&<div className="alerta erro erro-urna" role="alert" aria-live="assertive">{erro}</div>}
            {etapa==="CODIGO"&&<form onSubmit={aceitarCodigo} className="tela-etapa"><span className="tela-etiqueta">IDENTIFICAÇÃO ANÔNIMA</span><h1>Digite sua credencial</h1><p>O código libera um voto, mas não será associado à escolha.</p><label className="rotulo" htmlFor="codigo">Código de votação</label><input className="campo codigo entrada-urna" id="codigo" value={codigo} onChange={evento=>setCodigo(evento.target.value.replace(/\D/g,"").slice(0,5))} placeholder="00000" inputMode="numeric" pattern="[0-9]{5}" autoFocus autoComplete="off" maxLength={5}/><small>Digite os 5 números e pressione a tecla verde CONFIRMAR.</small></form>}
            {etapa==="ESCOLHA"&&<div className="tela-etapa"><span className="tela-etiqueta">SEU VOTO</span><h1>{eleicao.pergunta}</h1><p>Use as teclas ao lado para escolher SIM ou NÃO. Para votar em branco, use a tecla BRANCO.</p><div className="instrucao-urna">Escolha uma opção</div></div>}
            {etapa==="CONFIRMAR"&&<div className="tela-etapa"><span className="tela-etiqueta">CONFIRA SEU VOTO</span><p className="escolha-legenda">Sua escolha:</p><div className={`escolha-visor ${opcao?.toLowerCase()}`}>{opcao==="NAO"?"NÃO":opcao}</div><p>Pressione <strong>CONFIRMAR</strong> para registrar ou <strong>ANULAR</strong> para corrigir.</p></div>}
            {etapa==="RECIBO"&&<div className="tela-etapa recibo-voto" aria-live="polite"><div className="sucesso-icone" aria-hidden>✓</div><h1>Voto registrado</h1><p>Recibo anônimo:</p><div className="codigo recibo-codigo">{recibo}</div><small>O recibo não revela seu voto. A urna será liberada automaticamente para o próximo aluno.</small><div className="barra-tempo" aria-hidden><span/></div></div>}
            <div className="visor-rodape">Nenhum nome ou matrícula é solicitado.</div>
          </div>
        </div>

        <aside className="painel-urna" aria-label="Teclas da urna">
          <div className="painel-marca"><strong>URNA</strong><span>ESCOLAR</span></div>
          <div className="teclas-escolha">
            <button type="button" className={`tecla-voto tecla-sim ${opcao==="SIM"?"ativa":""}`} onClick={()=>escolher("SIM")} disabled={ocupado||etapa==="CODIGO"||etapa==="RECIBO"}><strong>SIM</strong><small>Aprovo a chapa</small></button>
            <button type="button" className={`tecla-voto tecla-nao ${opcao==="NAO"?"ativa":""}`} onClick={()=>escolher("NAO")} disabled={ocupado||etapa==="CODIGO"||etapa==="RECIBO"}><strong>NÃO</strong><small>Não aprovo</small></button>
          </div>
          <div className="teclas-acao">
            <button type="button" className={`tecla-acao tecla-branco ${opcao==="BRANCO"?"ativa":""}`} onClick={()=>escolher("BRANCO")} disabled={ocupado||etapa==="CODIGO"||etapa==="RECIBO"}>BRANCO</button>
            <button type="button" className="tecla-acao tecla-anular" onClick={anular} disabled={ocupado||etapa==="RECIBO"}>ANULAR</button>
            <button type="button" className="tecla-acao tecla-confirmar" onClick={confirmar} disabled={ocupado||etapa==="ESCOLHA"||etapa==="RECIBO"}>{ocupado?"AGUARDE":"CONFIRMAR"}</button>
          </div>
          <p className="painel-ajuda">Escolha uma opção e confirme seu voto.</p>
        </aside>
      </div>
      <div className="urna-base"><span/><p>JUSTIÇA ELEITORAL ESCOLAR</p><span/></div>
    </section>
  </main>;
}
