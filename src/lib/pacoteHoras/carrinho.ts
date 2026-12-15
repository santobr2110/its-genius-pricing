// Motor do Pacote de Horas (ITO). Funções puras — ver src/test/pacoteHorasCalc.test.ts.
// Custo de cada item = horas × custo-hora do nível (linha de pacote) ou do nível da tecnologia (atividade de consultoria).
// GP = % da modalidade sobre as horas de execução × custo-hora GP; rateado por horas entre os itens (custo interno, nunca vai à proposta).
// Preço: mesma cascata do SRE (computeCascata + decomporVenda), rentabilidade única definida na cotação.
import { computeCascata } from "@/lib/pricing/cascata";
import { decomporVenda, type ChegadaFixos } from "@/lib/pricing/chegada";
import { comissaoFromRent, type ComissaoTier } from "@/lib/comissaoRentabilidade";
import type { Modalidade, PhNivel, PhParams, PhTecnologia } from "./calc";
import { tecnologiasIncluidas } from "./calc";

export type TaxPercs = { pisPerc: number; cofinsPerc: number; issPerc: number };

/** Tecnologias do pacote: as do nível, filtradas pela seleção do vendedor; seleção vazia = todas do nível. */
export function tecnologiasDaLinha(l: Pick<LinhaPacotePh, "nivelId" | "tecnologiaIds">, tecs: PhTecnologia[]): PhTecnologia[] {
  const doNivel = tecnologiasIncluidas(l.nivelId, tecs);
  const sel = doNivel.filter((t) => l.tecnologiaIds?.includes(t.id));
  return sel.length ? sel : doNivel;
}

export interface LinhaPacotePh { id: string; nivelId: string; horas: number; tecnologiaIds: string[]; descontoPerc: number }
export interface AtividadePh { id: string; fase: string; atividade: string; tecnologiaId: string; horas: number; observacao?: string }

/** null = padrão dos Parâmetros. */
export interface ConfigPh {
  modalidade: Modalidade; municipio: string; descontoTotalPerc: number; encFinancPerc: number | null;
  rentabilidadePerc: number | null; pctGpConsultoria: number | null;
}
export const CONFIG_PH_PADRAO: ConfigPh = { modalidade: "pacote", municipio: "Joinville", descontoTotalPerc: 0, encFinancPerc: null, rentabilidadePerc: null, pctGpConsultoria: null };

export interface EntradaItemPh {
  itemId: string; fase: string | null; rotulo: string; nivelNome: string; tecnologias: string[];
  horas: number; custoHora: number; pctGp: number; custoHoraGp: number;
  rentabilidadeAlvoPerc: number; descontoPerc: number; codigoProduto: string; tax: TaxPercs | null; ausente?: boolean;
  /** Descritivo do código SKU, congelado com o item (ausente nos códigos antigos). */
  descritivoSku?: string;
}
export interface CampanhaAplicada { id: string; nome: string; descontoPerc: number }
export interface GlobaisPh {
  comissaoFixaPerc: number | null; retencaoPerc: number; irpjCsllPerc: number; irpjCsllConvencao: string;
  encFinancPerc: number; descontoTotalPerc: number; campanha: CampanhaAplicada | null; pisoPerc: number;
}

export function pctGpDaCotacao(c: ConfigPh, p: PhParams): number {
  return c.modalidade === "consultoria" ? (c.pctGpConsultoria ?? p.pctGpConsultoria) : p.pctGpPacote;
}

export function montarEntradas(
  modalidade: Modalidade, linhas: LinhaPacotePh[], atividades: AtividadePh[], niveis: PhNivel[], tecs: PhTecnologia[],
  params: PhParams, pctGp: number, rentabilidadePerc: number, taxPorProduto: (c: string) => TaxPercs | null,
  descritivoPorProduto?: (c: string) => string | undefined,
): EntradaItemPh[] {
  const nv = new Map(niveis.map((n) => [n.id, n]));
  const tc = new Map(tecs.map((t) => [t.id, t]));
  const cod = params.produtoPadrao; const tax = taxPorProduto(cod);
  const descritivoSku = descritivoPorProduto?.(cod);
  const base = { pctGp, custoHoraGp: params.custoHoraGp, rentabilidadeAlvoPerc: rentabilidadePerc, codigoProduto: cod, tax, ...(descritivoSku ? { descritivoSku } : {}) };
  if (modalidade === "pacote") {
    return linhas.map((l) => {
      const n = nv.get(l.nivelId);
      return { ...base, itemId: l.id, fase: null, rotulo: n ? `Pacote ${n.nome}` : "Nível não encontrado", nivelNome: n?.nome ?? "—",
        tecnologias: tecnologiasDaLinha(l, tecs).map((t) => t.nome),
        horas: l.horas, custoHora: n ? Number(n.custo_hora) : 0, descontoPerc: l.descontoPerc, ausente: !n };
    });
  }
  return atividades.map((a) => {
    const t = tc.get(a.tecnologiaId); const n = t ? nv.get(t.nivel_id) : undefined;
    return { ...base, itemId: a.id, fase: a.fase, rotulo: a.atividade, nivelNome: n?.nome ?? "—", tecnologias: t ? [t.nome] : [],
      horas: a.horas, custoHora: n ? Number(n.custo_hora) : 0, descontoPerc: 0, ausente: !t || !n || !t.ativo };
  });
}

export const horasGpItem = (e: EntradaItemPh) => (e.horas * e.pctGp) / 100;
export const custoExecucaoItem = (e: EntradaItemPh) => e.horas * e.custoHora;
export const custoItem = (e: EntradaItemPh) => custoExecucaoItem(e) + horasGpItem(e) * e.custoHoraGp;

export function descontoEfetivo(campanhaPerc: number, linhaPerc: number, totalPerc: number): number {
  return 100 * (1 - (1 - (campanhaPerc || 0) / 100) * (1 - (linhaPerc || 0) / 100) * (1 - (totalPerc || 0) / 100));
}

export interface ItemResultadoPh {
  entrada: EntradaItemPh; custoExecucao: number; custoGp: number; custoItem: number; comissaoCascataPerc: number;
  precoTabela: number; descontoEfetivoPerc: number; precoFinal: number; rentabilidadePerc: number; comissaoPerc: number;
  lucro: number; precoHora: number; fixos: ChegadaFixos | null; erros: string[];
}

export function computeItemPh(e: EntradaItemPh, g: GlobaisPh, tiers: ComissaoTier[]): ItemResultadoPh {
  const erros: string[] = [];
  if (e.ausente) erros.push("Nível ou tecnologia não encontrado/inativo no cadastro.");
  if (!Number.isInteger(e.horas) || e.horas < 1) erros.push("Horas devem ser um inteiro maior que zero.");
  if (!e.ausente && !e.tax) erros.push(`Produto ${e.codigoProduto} sem alíquotas para o município.`);
  const descontoEfetivoPerc = descontoEfetivo(g.campanha?.descontoPerc ?? 0, e.descontoPerc, g.descontoTotalPerc);
  const comissaoCascataPerc = g.comissaoFixaPerc ?? comissaoFromRent(e.rentabilidadeAlvoPerc, tiers);
  const vazio = { entrada: e, custoExecucao: 0, custoGp: 0, custoItem: 0, comissaoCascataPerc, precoTabela: 0, descontoEfetivoPerc,
    precoFinal: 0, rentabilidadePerc: 0, comissaoPerc: 0, lucro: 0, precoHora: 0, fixos: null };
  if (erros.length) return { ...vazio, erros };
  const ce = custoExecucaoItem(e), cg = horasGpItem(e) * e.custoHoraGp, c = ce + cg;
  const cas = computeCascata(c, { ...e.tax!, comissaoPerc: comissaoCascataPerc + g.retencaoPerc, irpjCsllPerc: g.irpjCsllPerc, encFinancPerc: g.encFinancPerc, lucroPerc: e.rentabilidadeAlvoPerc });
  if (cas.invalido) return { ...vazio, custoItem: c, erros: ["Preço impossível: soma dos percentuais ≥ 100%."] };
  const fixos: ChegadaFixos = { ...e.tax!, irpjCsllPerc: g.irpjCsllPerc, encFinancPerc: g.encFinancPerc, retencaoPerc: g.retencaoPerc };
  const d = decomporVenda(c, cas.precoVenda, descontoEfetivoPerc, fixos, tiers, g.comissaoFixaPerc);
  return { entrada: e, custoExecucao: ce, custoGp: cg, custoItem: c, comissaoCascataPerc, precoTabela: cas.precoVenda, descontoEfetivoPerc,
    precoFinal: d.precoFinal, rentabilidadePerc: d.rentabilidadePerc, comissaoPerc: d.comissaoPerc, lucro: d.lucro,
    precoHora: d.precoFinal / e.horas, fixos, erros };
}

export interface CarrinhoPh {
  itens: ItemResultadoPh[]; campanha: CampanhaAplicada | null;
  horasExecucao: number; horasGp: number; custoExecucao: number; custoGp: number; custoTotal: number; custoHoraMedio: number;
  precoTabelaTotal: number; precoFinalTotal: number; lucroTotal: number; rentabilidadePerc: number; precoHoraMedio: number;
  temErros: boolean; abaixoPiso: boolean; pisoPerc: number;
}

export function computeCarrinhoPh(entradas: EntradaItemPh[], g: GlobaisPh, tiers: ComissaoTier[]): CarrinhoPh {
  const itens = entradas.map((e) => computeItemPh(e, g, tiers));
  const ok = itens.filter((i) => !i.erros.length);
  const sum = (f: (i: ItemResultadoPh) => number) => ok.reduce((s, i) => s + f(i), 0);
  const horasExecucao = sum((i) => i.entrada.horas), custoExecucao = sum((i) => i.custoExecucao), custoGp = sum((i) => i.custoGp);
  const precoFinalTotal = sum((i) => i.precoFinal), lucroTotal = sum((i) => i.lucro);
  const rentabilidadePerc = precoFinalTotal > 0 ? (lucroTotal / precoFinalTotal) * 100 : 0;
  return {
    itens, campanha: g.campanha, horasExecucao, horasGp: sum((i) => horasGpItem(i.entrada)), custoExecucao, custoGp, custoTotal: custoExecucao + custoGp,
    custoHoraMedio: horasExecucao > 0 ? custoExecucao / horasExecucao : 0,
    precoTabelaTotal: sum((i) => i.precoTabela), precoFinalTotal, lucroTotal, rentabilidadePerc,
    precoHoraMedio: horasExecucao > 0 ? precoFinalTotal / horasExecucao : 0,
    temErros: itens.some((i) => i.erros.length > 0),
    abaixoPiso: precoFinalTotal > 0 && rentabilidadePerc < g.pisoPerc - 0.005, pisoPerc: g.pisoPerc,
  };
}

/** A proposta só pode ser emitida acima do piso ou com aprovação aprovada. */
export function podeEmitirPh(c: Pick<CarrinhoPh, "abaixoPiso" | "temErros" | "precoFinalTotal">, statusAprovacao: string | null): boolean {
  if (c.temErros || !(c.precoFinalTotal > 0)) return false;
  return !c.abaixoPiso || statusAprovacao === "approved";
}

// ---------- Snapshot ----------
export interface SnapshotPh {
  versao: number; congeladoEm: string; congeladoPor: string; municipio: string; modalidade: Modalidade;
  comissaoTiers: ComissaoTier[]; globais: GlobaisPh; itens: EntradaItemPh[];
  linhas: LinhaPacotePh[]; atividades: AtividadePh[];
}

export function congelar(modalidade: Modalidade, linhas: LinhaPacotePh[], atividades: AtividadePh[], entradas: EntradaItemPh[], g: GlobaisPh,
  municipio: string, usuario: string, tiers: ComissaoTier[], versaoAnterior = 0, agora = new Date()): SnapshotPh {
  const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
  return { versao: versaoAnterior + 1, congeladoEm: agora.toISOString(), congeladoPor: usuario, municipio, modalidade,
    comissaoTiers: clone(tiers), globais: clone(g), itens: clone(entradas.filter((e) => !e.ausente)), linhas: clone(linhas), atividades: clone(atividades) };
}
export const entradasDoSnapshot = (s: SnapshotPh): EntradaItemPh[] => s.itens.map((i) => ({ ...i, tecnologias: [...i.tecnologias], tax: i.tax ? { ...i.tax } : null }));
export const globaisDoSnapshot = (s: SnapshotPh): GlobaisPh => ({ ...s.globais, campanha: s.globais.campanha ? { ...s.globais.campanha } : null });

/** A cotação aberta ainda é exatamente a congelada? */
export function mesmasEntradasPh(s: SnapshotPh, modalidade: Modalidade, linhas: LinhaPacotePh[], atividades: AtividadePh[], c: ConfigPh, rentabilidade: number, pctGp: number): boolean {
  if (s.modalidade !== modalidade || s.municipio !== c.municipio || (s.globais.descontoTotalPerc ?? 0) !== (c.descontoTotalPerc || 0)) return false;
  if (c.encFinancPerc != null && c.encFinancPerc !== s.globais.encFinancPerc) return false;
  if (s.itens.some((i) => i.rentabilidadeAlvoPerc !== rentabilidade || i.pctGp !== pctGp)) return false;
  const a = modalidade === "pacote" ? s.linhas : s.atividades;
  const b = modalidade === "pacote" ? linhas : atividades;
  return JSON.stringify(a) === JSON.stringify(b);
}

export function diferencasParametrosPh(s: SnapshotPh, vivo: EntradaItemPh[], g: GlobaisPh, tiers: ComissaoTier[]): string[] {
  const out: string[] = []; const o = s.globais;
  if (o.comissaoFixaPerc !== g.comissaoFixaPerc) out.push("Regra de comissão alterada");
  if (o.retencaoPerc !== g.retencaoPerc) out.push(`Retenção ${o.retencaoPerc}% → ${g.retencaoPerc}%`);
  if (o.irpjCsllPerc !== g.irpjCsllPerc) out.push(`IR/CSLL ${o.irpjCsllPerc}% → ${g.irpjCsllPerc}%`);
  if (o.encFinancPerc !== g.encFinancPerc) out.push(`Encargos ${o.encFinancPerc}% → ${g.encFinancPerc}%`);
  if (JSON.stringify(s.comissaoTiers) !== JSON.stringify(tiers)) out.push("Escala Selbetti alterada");
  for (const e of vivo) {
    const i = s.itens.find((x) => x.itemId === e.itemId); if (!i) continue;
    if (i.custoHora !== e.custoHora || i.custoHoraGp !== e.custoHoraGp) out.push(`${e.rotulo}: custo-hora alterado`);
    if (i.codigoProduto !== e.codigoProduto) out.push(`Código de produto ${i.codigoProduto} → ${e.codigoProduto}`);
    if (JSON.stringify(i.tax) !== JSON.stringify(e.tax)) out.push(`${e.rotulo}: alíquotas alteradas`);
  }
  return Array.from(new Set(out));
}

export function proximoCodigoPh(existentes: (string | null)[], hoje = new Date()): string {
  const d = `${hoje.getFullYear()}${String(hoje.getMonth() + 1).padStart(2, "0")}${String(hoje.getDate()).padStart(2, "0")}`;
  const pre = `ITS-PH-${d}-`;
  const max = existentes.reduce((m, c) => (c?.startsWith(pre) ? Math.max(m, Number(c.slice(pre.length)) || 0) : m), 0);
  return `${pre}${String(max + 1).padStart(3, "0")}`;
}

/** Estrutura sem preço nem cliente, para a biblioteca de templates. */
export function estruturaParaTemplate(modalidade: Modalidade, linhas: LinhaPacotePh[], atividades: AtividadePh[]) {
  return modalidade === "pacote"
    ? { linhas: linhas.map(({ nivelId, horas, tecnologiaIds }) => ({ nivelId, horas, tecnologiaIds })) }
    : { atividades: atividades.map(({ fase, atividade, tecnologiaId, horas, observacao }) => ({ fase, atividade, tecnologiaId, horas, observacao })) };
}
