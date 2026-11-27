"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import CampoSenha from "@/components/CampoSenha"; 

type Eleicao = { id:number; nome:string; chapa:string; pergunta:string; status:"RASCUNHO"|"ABERTA"|"ENCERRADA"; abre_em:string|null; encerra_em:string|null };
type Resumo = { sim:number; nao:number; branco:number; total:number; codigos_total:number; codigos_usados:number; urnas:number };
type Usuario = { id:number; nome:string; email:string; perfil:"DEV"|"PROFESSOR"; ativo:boolean };

async function chamar(url:string, opcoes:RequestInit = {}) {
  const resposta = await fetch(url, { ...opcoes, headers:{ "Content-Type":"application/json", ...(opcoes.headers || {}) } });
  const corpo = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Error(corpo.erro || "Operação não concluída.");
  return corpo;
}

export default function PainelAdmin({ eleicao, eleicoes, resumo, usuarios, podeGerenciarAcessos, usuarioAtualId }: { eleicao:Eleicao|null; eleicoes:Eleicao[]; resumo:Resumo|null; usuarios:Usuario[]; podeGerenciarAcessos:boolean; usuarioAtualId:number }) {
  const router = useRouter();
  const [mensagem,setMensagem] = useState("");
  const [erro,setErro] = useState("");
  const [ocupado,setOcupado] = useState(false);
  const [codigos,setCodigos] = useState<string[]>([]);

  async function executar(acao:()=>Promise<unknown>, sucesso:string) {
    setOcupado(true); setErro(""); setMensagem("");
    try { await acao(); setMensagem(sucesso); router.refresh(); }
    catch (e) { setErro(e instanceof Error ? e.message : "Erro inesperado."); }
    finally { setOcupado(false); }
  }

  async function salvar(evento:FormEvent<HTMLFormElement>) {
    evento.preventDefault(); const fd = new FormData(evento.currentTarget);
    await executar(() => chamar("/api/admin/eleicao", { method:"POST", body:JSON.stringify({id:eleicao?.id,nome:fd.get("nome"),chapa:fd.get("chapa"),pergunta:fd.get("pergunta")}) }), "Eleição salva.");
  }

  async function gerar(evento:FormEvent<HTMLFormElement>) {
    evento.preventDefault(); const qtd = Number(new FormData(evento.currentTarget).get("quantidade"));
    setOcupado(true); setErro(""); setMensagem("");
    if(!eleicao)return;
    try { const corpo = await chamar("/api/admin/codigos", {method:"POST",body:JSON.stringify({eleicaoId:eleicao.id,quantidade:qtd})}); setCodigos(corpo.codigos); setMensagem(`${qtd} códigos gerados. Imprima ou salve agora: eles não poderão ser consultados novamente.`); router.refresh(); }
    catch(e) { setErro(e instanceof Error ? e.message : "Erro inesperado."); } finally { setOcupado(false); }
  }

  async function criarProfessor(evento:FormEvent<HTMLFormElement>) {
    evento.preventDefault(); const fd=new FormData(evento.currentTarget);
    await executar(()=>chamar("/api/admin/professores",{method:"POST",body:JSON.stringify({nome:fd.get("nome"),email:fd.get("email"),senha:fd.get("senha"),perfil:fd.get("perfil")})}),"Acesso criado.");
    evento.currentTarget.reset();
  }

  async function atualizarUsuario(evento:FormEvent<HTMLFormElement>,id:number) {
    evento.preventDefault();const fd=new FormData(evento.currentTarget);const senha=String(fd.get("senha")||"");
    await executar(()=>chamar("/api/admin/professores",{method:"PATCH",body:JSON.stringify({id,nome:fd.get("nome"),email:fd.get("email"),perfil:fd.get("perfil"),ativo:fd.get("ativo")==="true",...(senha?{senha}:{})})}),"Acesso atualizado.");
  }

  async function excluirEleicao() {
    if(!eleicao)return;
    const confirmacao=prompt(`Esta ação apagará definitivamente a eleição \"${eleicao.nome}\", seus códigos, urnas, votos e recibos.\n\nDigite EXCLUIR para confirmar:`);
    if(confirmacao!=="EXCLUIR")return;
    await executar(()=>chamar("/api/admin/eleicao",{method:"DELETE",body:JSON.stringify({eleicaoId:eleicao.id})}),"Eleição excluída.");
    router.push("/admin");
  }

  async function trocarSenha(evento:FormEvent<HTMLFormElement>) {
    evento.preventDefault(); const form=evento.currentTarget; const fd=new FormData(form);
    if(fd.get("novaSenha")!==fd.get("confirmacao")){setErro("A confirmação da nova senha não confere.");return;}
    await executar(()=>chamar("/api/conta/senha",{method:"POST",body:JSON.stringify({senhaAtual:fd.get("senhaAtual"),novaSenha:fd.get("novaSenha")})}),"Senha alterada. Os outros acessos desta conta foram encerrados.");
    form.reset();
  }

  const podeEditar = !eleicao || eleicao.status === "RASCUNHO";
  return (
    <>
      {(erro || mensagem) && <div className={`alerta ${erro ? "erro" : "sucesso"}`} style={{marginTop:20}} role="alert">{erro || mensagem}</div>}
      <section className="cartao"><div className="barra-acoes" style={{justifyContent:"space-between"}}><div><h2 style={{marginBottom:6}}>Eleições</h2><p className="subtitulo" style={{marginBottom:0}}>Consulte eleições anteriores ou prepare uma nova votação.</p></div><a className="botao" href="/admin?nova=1">Nova eleição</a></div>
        {eleicoes.length>0&&<div className="tabela-wrap" style={{marginTop:20}}><table><thead><tr><th>Eleição</th><th>Chapa</th><th>Situação</th><th>Ações</th></tr></thead><tbody>{eleicoes.map(item=><tr key={item.id}><td>{item.nome}</td><td>{item.chapa}</td><td><span className={`status ${item.status}`}>{item.status}</span></td><td><div className="barra-acoes"><a className="botao botao-secundario" href={`/admin?eleicao=${item.id}`}>Abrir painel</a>{item.status==="ENCERRADA"&&<a className="botao botao-secundario" href={`/admin/relatorio?eleicao=${item.id}`}>Relatório</a>}</div></td></tr>)}</tbody></table></div>}
        {eleicoes.length===0&&<p style={{marginTop:20,marginBottom:0}}>Nenhuma eleição cadastrada.</p>}
      </section>
      {resumo && <section className="cartao"><h2>Visão geral</h2><div className="grade">
        <div className="metrica"><span>Votos registrados</span><strong>{resumo.total}</strong></div>
        <div className="metrica"><span>Códigos utilizados</span><strong>{resumo.codigos_usados} <small>/ {resumo.codigos_total}</small></strong></div>
        <div className="metrica"><span>Urnas participantes</span><strong>{resumo.urnas}</strong></div>
      </div>{eleicao?.status === "ENCERRADA" && <div className="barra-acoes" style={{marginTop:20}}><a className="botao" href={`/admin/relatorio?eleicao=${eleicao.id}`}>Ver relatório consolidado</a><a className="botao botao-secundario" href={`/api/admin/relatorio.csv?eleicao=${eleicao.id}`}>Baixar CSV auditável</a></div>}</section>}

      <section className="cartao"><h2>Configuração da eleição</h2>
        <form onSubmit={salvar}>
          <div className="grade-2"><div className="grupo"><label className="rotulo">Nome da eleição</label><input className="campo" name="nome" defaultValue={eleicao?.nome || "Eleição do Grêmio Estudantil"} disabled={!podeEditar} required maxLength={160}/></div><div className="grupo"><label className="rotulo">Nome da chapa única</label><input className="campo" name="chapa" defaultValue={eleicao?.chapa || ""} disabled={!podeEditar} required maxLength={160}/></div></div>
          <div className="grupo"><label className="rotulo">Pergunta exibida aos alunos</label><input className="campo" name="pergunta" defaultValue={eleicao?.pergunta || "Você aprova esta chapa para o Grêmio Estudantil?"} disabled={!podeEditar} required maxLength={240}/></div>
          {podeEditar && <button className="botao" disabled={ocupado}>Salvar configuração</button>}
        </form>
        {eleicao&&<div className="separador"/>}
        {eleicao&&<div className="barra-acoes"><button type="button" className="botao botao-perigo" disabled={ocupado} onClick={excluirEleicao}>Excluir eleição e todos os seus dados</button><span className="miudo">Disponível para DEV e professor; exige confirmação digitada.</span></div>}
      </section>

      {eleicao && eleicao.status === "RASCUNHO" && <section className="cartao" id="codigos-impressao"><h2>Credenciais anônimas — {eleicao.nome}</h2><p className="subtitulo">Chapa: <strong>{eleicao.chapa}</strong>. Distribua uma credencial por aluno. Nenhum nome ou matrícula é armazenado.</p>
        <form className="barra-acoes nao-imprimir" onSubmit={gerar}><input className="campo" style={{maxWidth:180}} name="quantidade" type="number" defaultValue={120} min={1} max={1000} required/><button className="botao" disabled={ocupado}>Gerar códigos</button></form>
        {codigos.length > 0 && <><div className="barra-acoes nao-imprimir" style={{marginTop:18}}><button className="botao botao-secundario" onClick={()=>window.print()}>Imprimir códigos</button></div><div className="codigos">{codigos.map(c=><div className="credencial" key={c}>{c}</div>)}</div></>}
      </section>}

      {eleicao && <section className="cartao"><h2>Controle da votação</h2>
        {eleicao.status === "RASCUNHO" && <><p>Ao abrir, a configuração e a geração de novos códigos serão bloqueadas.</p><button className="botao botao-grande" disabled={ocupado || !resumo?.codigos_total} onClick={()=>confirm("Abrir a votação agora?") && executar(()=>chamar("/api/admin/eleicao/status",{method:"POST",body:JSON.stringify({eleicaoId:eleicao.id,status:"ABERTA"})}),"Votação aberta.")}>Abrir votação</button></>}
        {eleicao.status === "ABERTA" && <><div className="alerta">A votação está aberta em todas as urnas. O resultado permanece oculto até o encerramento.</div><button className="botao botao-perigo botao-grande" disabled={ocupado} onClick={()=>confirm("Encerrar globalmente? Esta ação é definitiva.") && executar(()=>chamar("/api/admin/eleicao/status",{method:"POST",body:JSON.stringify({eleicaoId:eleicao.id,status:"ENCERRADA"})}),"Votação encerrada.")}>Encerrar e totalizar</button></>}
        {eleicao.status === "ENCERRADA" && <p>A eleição foi encerrada globalmente. Nenhuma urna aceita novos votos.</p>}
      </section>}

      {podeGerenciarAcessos&&<section className="cartao"><h2>Gestão de acessos</h2><p className="subtitulo">Somente usuários DEV veem esta área. Professores podem administrar eleições e urnas, mas não podem criar ou editar acessos.</p>
        <form onSubmit={criarProfessor}>
          <div className="grade"><div className="grupo"><label className="rotulo">Nome</label><input className="campo" name="nome" required maxLength={120}/></div><div className="grupo"><label className="rotulo">E-mail</label><input className="campo" name="email" type="email" required maxLength={190}/></div><div className="grupo"><label className="rotulo">Nível</label><select className="campo" name="perfil" defaultValue="PROFESSOR"><option value="PROFESSOR">Professor</option><option value="DEV">DEV</option></select></div></div>
          <div className="grupo"><label className="rotulo">Senha inicial</label><CampoSenha style={{maxWidth:360}} name="senha" required minLength={12} maxLength={200}/></div>
          <button className="botao" disabled={ocupado}>Criar acesso</button>
        </form>
        {usuarios.length>0&&<><div className="separador"/><h3>Acessos cadastrados</h3>{usuarios.map(item=><form className="acesso-linha" key={item.id} onSubmit={evento=>atualizarUsuario(evento,item.id)}><div className="grade"><div className="grupo"><label className="rotulo">Nome</label><input className="campo" name="nome" defaultValue={item.nome} required/></div><div className="grupo"><label className="rotulo">E-mail</label><input className="campo" name="email" type="email" defaultValue={item.email} required/></div><div className="grupo"><label className="rotulo">Nível</label><select className="campo" name="perfil" defaultValue={item.perfil} disabled={item.id===usuarioAtualId}><option value="PROFESSOR">Professor</option><option value="DEV">DEV</option></select>{item.id===usuarioAtualId&&<input type="hidden" name="perfil" value="DEV"/>}</div></div><div className="grade-2"><div className="grupo"><label className="rotulo">Situação</label><select className="campo" name="ativo" defaultValue={String(item.ativo)} disabled={item.id===usuarioAtualId}><option value="true">Ativo</option><option value="false">Desativado</option></select>{item.id===usuarioAtualId&&<input type="hidden" name="ativo" value="true"/>}</div><div className="grupo"><label className="rotulo">Nova senha (opcional)</label><CampoSenha name="senha" minLength={12} placeholder="Deixe em branco para manter"/></div></div><button className="botao botao-secundario" disabled={ocupado}>Salvar acesso</button></form>)}</>}
      </section>}

      <section className="cartao"><h2>Segurança da sua conta</h2><p className="subtitulo">Troque a senha inicial após o primeiro acesso.</p>
        <form onSubmit={trocarSenha}><div className="grade"><div className="grupo"><label className="rotulo">Senha atual</label><CampoSenha name="senhaAtual" required minLength={12}/></div><div className="grupo"><label className="rotulo">Nova senha</label><CampoSenha name="novaSenha" required minLength={12}/></div><div className="grupo"><label className="rotulo">Confirmar nova senha</label><CampoSenha name="confirmacao" required minLength={12}/></div></div><button className="botao" disabled={ocupado}>Alterar senha</button></form>
      </section>
    </>
  );
}
