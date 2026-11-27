import { NextRequest, NextResponse } from "next/server";

export function jsonErro(mensagem: string, status = 400) {
  return NextResponse.json({ erro: mensagem }, { status });
}

/**
 * Usa uma origem confiavel para validar formularios e APIs atras do proxy.
 * O Host interno do Docker pode ser diferente do dominio visto pelo navegador.
 */
export function urlPublica(req: NextRequest): URL {
  const configurada = process.env.ORIGEM_PUBLICA?.trim();
  if (configurada) return new URL(configurada);

  if (process.env.NODE_ENV === "production") {
    throw new Error("Defina ORIGEM_PUBLICA (ex.: https://votacao.exemplo.com) para rodar em producao atras de um proxy.");
  }

  return new URL(req.url);
}

export function origemValida(req: NextRequest): boolean {
  const origem = req.headers.get("origin");
  if (!origem) return true;
  try {
    return new URL(origem).origin === urlPublica(req).origin;
  } catch {
    return false;
  }
}

export function impedirOrigemExterna(req: NextRequest) {
  return origemValida(req) ? null : jsonErro("Origem da requisicao nao permitida.", 403);
}
