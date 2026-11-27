import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth";
import FormLogin from "./form-login";

export default async function Login() {
  if (await usuarioAtual()) redirect("/");
  return (
    <main className="pagina login">
      <div className="cartao">
        <div className="marca" style={{ marginBottom: 28 }}>
          <span className="marca-icone">V</span><span className="marca-texto"><strong>Votação</strong><small>Escolar</small></span>
        </div>
        <h1 style={{ fontSize: 38 }}>Acesso da equipe</h1>
        <p className="subtitulo">Entre para abrir uma urna ou administrar a eleição.</p>
        <FormLogin />
      </div>
      <p className="miudo" style={{ textAlign:"center", marginTop:18 }}>O voto do estudante não é associado ao login do professor.</p>
    </main>
  );
}
