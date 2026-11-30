// Ferramenta de endpoint: faixas marginais progressivas (cada faixa cobra a própria fatia). Puro.
/** Faixa marginal da ferramenta de endpoint: ativos de `de` até `ate` (null = sem limite) pagam `valor` por ativo. */
export interface FaixaEndpoint { de: number; ate: number | null; valor: number }

/** Valida faixas contíguas, ordenadas, sem buraco nem sobreposição. Retorna a lista de problemas (vazia = válida). */
export function validarFaixasEndpoint(faixas: FaixaEndpoint[]): string[] {
  const erros: string[] = [];
  faixas.forEach((f, i) => {
    const n = i + 1;
    if (!Number.isInteger(f.de) || f.de < 1) erros.push(`Faixa ${n}: "de" deve ser inteiro ≥ 1.`);
    if (f.ate !== null && (!Number.isInteger(f.ate) || f.ate < f.de)) erros.push(`Faixa ${n}: "até" deve ser inteiro ≥ "de".`);
    if (!(f.valor >= 0)) erros.push(`Faixa ${n}: valor por ativo inválido.`);
    if (i === 0 && f.de !== 1) erros.push("A primeira faixa deve começar em 1 ativo.");
    if (i > 0) {
      const ant = faixas[i - 1];
      if (ant.ate === null) erros.push(`Faixa ${n}: a faixa anterior não tem limite, não pode haver outra depois.`);
      else if (f.de <= ant.ate) erros.push(`Faixa ${n}: sobrepõe a faixa ${i}.`);
      else if (f.de > ant.ate + 1) erros.push(`Faixa ${n}: há buraco entre ${ant.ate} e ${f.de}.`);
    }
  });
  return erros;
}

/** Custo marginal progressivo: cada faixa cobra a própria fatia de ativos. Aplica piso mensal, se maior. 0 ativos = 0 (sem piso). */
export function custoEndpoint(ativos: number, faixas: FaixaEndpoint[], pisoMensal: number): number {
  if (!(ativos > 0)) return 0;
  let total = 0;
  for (const f of faixas) {
    const fim = f.ate === null ? ativos : Math.min(ativos, f.ate);
    const qtd = fim - f.de + 1;
    if (qtd > 0) total += qtd * f.valor;
  }
  return Math.max(total, pisoMensal);
}
