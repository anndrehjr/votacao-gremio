import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/auth";

export default async function Inicio() {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/login");
  redirect("/admin");
}
