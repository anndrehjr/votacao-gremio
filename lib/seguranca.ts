import { createHash, createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";

const ALFABETO = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function tokenAleatorio(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashToken(valor: string): string {
  return createHash("sha256").update(valor).digest("hex");
}

export function normalizarCodigo(valor: string): string {
  return valor.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function hashCodigo(valor: string): string {
  const segredo = process.env.SEGREDO_CODIGOS;
  if (!segredo || segredo.length < 32) throw new Error("SEGREDO_CODIGOS invalido");
  return createHmac("sha256", segredo).update(normalizarCodigo(valor)).digest("hex");
}

export function codigoHumano(): string {
  return randomInt(0, 100000).toString().padStart(5, "0");
}

export function recibo(): string {
  const raw = randomBytes(16);
  let valor = "";
  for (let i = 0; i < 16; i++) valor += ALFABETO[raw[i] % ALFABETO.length];
  return `V-${valor.slice(0, 4)}-${valor.slice(4, 8)}-${valor.slice(8, 12)}-${valor.slice(12)}`;
}

export function mesmoTexto(a: string, b: string): boolean {
  const aa = Buffer.from(a);
  const bb = Buffer.from(b);
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}

export { randomUUID };
