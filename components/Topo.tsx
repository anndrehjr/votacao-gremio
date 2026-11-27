import Link from "next/link";
import { type UsuarioSessao } from "@/lib/auth";

export function Topo({ usuario }: { usuario: UsuarioSessao }) {
  return (
    <header className="topo">
      <Link href="/admin" className="marca">
        <span className="marca-icone" aria-hidden>V</span>
        <span className="marca-texto"><strong>Votação</strong><small>Escolar</small></span>
      </Link>
      <nav className="navegacao" aria-label="Navegação principal">
        <Link className="nav-link" href="/admin"><span aria-hidden>▦</span>Painel</Link>
        <Link className="nav-link" href="/urna"><span aria-hidden>□</span>Abrir urna</Link>
      </nav>
      <div className="acoes-topo">
        <div className="identidade"><span className="avatar" aria-hidden>{usuario.nome.slice(0,2).toUpperCase()}</span><span><strong>{usuario.nome}</strong><small>{usuario.perfil === "DEV" ? "Acesso DEV" : "Professor"}</small></span></div>
        <form action="/api/auth/logout" method="post"><button className="sair">Sair da conta</button></form>
      </div>
    </header>
  );
}
