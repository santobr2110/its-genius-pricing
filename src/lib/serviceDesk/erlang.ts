/** Erlang B pela recursão B(n) = A·B(n−1) / (n + A·B(n−1)) — nunca por fatorial (estoura em N alto). */
export function erlangB(n: number, a: number): number {
  let b = 1;
  for (let k = 1; k <= n; k++) b = (a * b) / (k + a * b);
  return b;
}

export function erlangC(n: number, a: number): number {
  const b = erlangB(n, a);
  return b / (1 - (a / n) * (1 - b));
}

/** Tempo médio de espera (s). Válido só para N > A; fora disso, infinito. */
export function asa(n: number, a: number, ahtSegundos: number): number {
  if (n <= a) return Infinity;
  return (erlangC(n, a) * ahtSegundos) / (n - a);
}

export function intensidadeTrafego(p: { volumeMensal: number; diasCorridos: number; percPico: number; ahtSegundos: number }): number {
  const chamadosPico = (p.volumeMensal / p.diasCorridos) * p.percPico;
  return chamadosPico * (p.ahtSegundos / 3600);
}

/** Menor N ≥ 1 com N > A e ASA(N, A) ≤ TME alvo. Volume zero ⇒ 1. */
export function agentesMinimos(p: { volumeMensal: number; diasCorridos: number; percPico: number; ahtSegundos: number; tmeAlvoSegundos: number; maxAgentes?: number }): number {
  if (!(p.volumeMensal > 0)) return 1;
  const a = intensidadeTrafego(p);
  const max = p.maxAgentes ?? 100;
  for (let n = 1; n <= max; n++) if (n > a && asa(n, a, p.ahtSegundos) <= p.tmeAlvoSegundos) return n;
  return max;
}
