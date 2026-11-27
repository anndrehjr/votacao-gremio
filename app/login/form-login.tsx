"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import CampoSenha from "@/components/CampoSenha"; 

export default function FormLogin() {
  const router = useRouter();
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault(); setErro(""); setOcupado(true);
    const dados = new FormData(evento.currentTarget);
    const resposta = await fetch("/api/auth/login", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ email:dados.get("email"), senha:dados.get("senha") }) });
    const corpo = await resposta.json();
    if (!resposta.ok) { setErro(corpo.erro || "Não foi possível entrar."); setOcupado(false); return; }
    router.push(corpo.destino); router.refresh();
  }

  return (
    <form onSubmit={enviar}>
      {erro && <div className="alerta erro" role="alert">{erro}</div>}
      <div className="grupo"><label className="rotulo" htmlFor="email">E-mail</label><input className="campo" id="email" name="email" type="email" autoComplete="username" required /></div>
      <div className="grupo"><label className="rotulo" htmlFor="senha">Senha</label><CampoSenha id="senha" name="senha" autoComplete="current-password" required minLength={8} /></div>
      <button className="botao botao-grande" style={{ width:"100%" }} disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
