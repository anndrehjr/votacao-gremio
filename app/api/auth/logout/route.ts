import { NextRequest, NextResponse } from "next/server";
import { encerrarSessao } from "@/lib/auth";
import { impedirOrigemExterna, urlPublica } from "@/lib/http";

export async function POST(req: NextRequest) {
  const bloqueio = impedirOrigemExterna(req); if (bloqueio) return bloqueio;
  await encerrarSessao();
  return NextResponse.redirect(new URL("/login", urlPublica(req)), 303);
}
