// Rotinas preventivas convertidas em chamados-equivalentes por pacote. Puro: recebe o catálogo já carregado.
export interface RotinaCatalogo {
  nome: string; pacote: "Base" | "Avancado";
  chamadosEquivMes: number; execucao: "remoto" | "field";
  automatizada: boolean; ativa: boolean;
}

/** Demanda em chamados-equivalentes por pacote. Rotina inativa ou automatizada não gera demanda. */
export function demandaRotinas(
  catalogo: RotinaCatalogo[],
  opts: { rotinasAtivo: boolean; sitePresencialAtivo: boolean; fieldExigeSite: boolean },
): { base: number; avancado: number } {
  const out = { base: 0, avancado: 0 };
  if (!opts.rotinasAtivo) return out;
  for (const r of catalogo) {
    if (!r.ativa || r.automatizada) continue;
    if (opts.fieldExigeSite && r.execucao === "field" && !opts.sitePresencialAtivo) continue;
    if (r.pacote === "Base") out.base += r.chamadosEquivMes; else out.avancado += r.chamadosEquivMes;
  }
  return out;
}
