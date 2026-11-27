const tentativas = new Map<string, { total: number; reinicia: number }>();

export function limitado(chave: string, maximo: number, janelaMs: number): boolean {
  const agora = Date.now();
  const atual = tentativas.get(chave);
  if (!atual || atual.reinicia <= agora) {
    tentativas.set(chave, { total: 1, reinicia: agora + janelaMs });
    return false;
  }
  atual.total++;
  return atual.total > maximo;
}

export function limparLimite(chave: string) {
  tentativas.delete(chave);
}
