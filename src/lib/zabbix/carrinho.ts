// Motor de cálculo das Subscrições Zabbix (Fase 3). Funções puras — ver src/test/zabbixCalc.test.ts.
// Etapa 1 resolve as entradas (catálogo vivo ou snapshot congelado); etapa 2 calcula só sobre EntradaLinha.
import { decomporVenda, type ChegadaFixos } from "@/lib/pricing/chegada";
import { comissaoFromRent, type ComissaoTier } from "@/lib/comissaoRentabilidade";
import { resolveDescontos, SKU_ACADEMY, type CategoriaZbx, type Descontos, type OrigemDesconto, type ZabbixParams, type ZabbixSubscription } from "./calc";

export type TaxPercs = { pisPerc: number; cofinsPerc: number; issPerc: number };
export type OrigemDescontos = Record<keyof Descontos, OrigemDesconto>;

export interface LinhaZbx { id: string; subscriptionId: string; quantidade: number; descontoPerc: number;
  /** Rentabilidade alvo (só SKUs de custo direto). */
  margemPerc?: number }

export interface ConfigZbx {
  publicTender?: boolean;
  municipio: string; temRO: boolean; pagamento30d: boolean;
  descontoTotalPerc: number; encFinancPerc: number | null; convencao: "padrao_site" | "roi_ito";
}
export const CONFIG_ZBX_PADRAO: ConfigZbx = { municipio: "Joinville", temRO: true, pagamento30d: true, publicTender: false, descontoTotalPerc: 0, encFinancPerc: null, convencao: "padrao_site" };

export interface CenarioCusto { temRO: boolean; pagamento30d: boolean; publicTender?: boolean }

/** Tudo o que o cálculo precisa, já resolvido e livre de acesso a banco. */
export interface EntradaLinha {
  /** Condição negociada e congelada da cotação, já após todos os descontos do fornecedor. */
  custoNegociado?: { efetivoBrl: number; intermediarioBrl?: number; motivo: string };
  publicTenderPerc?: number;
  /** SKU de custo direto em R$: sem descontos de fabricante; preço = cascata(custo, margem). */
  custoDireto?: number | null; margemPerc?: number;
  linhaId: string; subscriptionId: string; partNumber: string; nome: string;
  categoria: CategoriaZbx; unidade: string;
  vendaUnitaria: number; listaUsd: number | null; listaBrl: number | null;
  cambio: number; descontos: Descontos; origemDesconto: OrigemDescontos;
  codigoProduto: string; tax: TaxPercs | null;
  /** Descritivo do código SKU, congelado com a linha (ausente nos códigos antigos). */
  descritivoSku?: string;
  quantidade: number; descontoPerc: number;
  permiteQuantidade: boolean; quantidadeMaxima: number | null;
  pisoRentabilidadePerc: number | null;
  /** SKU não encontrado no catálogo (só no caminho vivo). */
  ausente?: boolean;
}

/** Parâmetros globais do cálculo (vivos ou congelados). */
export interface GlobaisZbx {
  cenario: CenarioCusto; comissaoFixaPerc: number | null;
  retencaoPerc: number; irpjCsllPerc: number; encFinancPerc: number; descontoTotalPerc: number;
}

export function montarEntradas(
  linhas: LinhaZbx[], catalogo: ZabbixSubscription[], params: ZabbixParams,
  taxPorProduto: (codigo: string) => TaxPercs | null,
  descritivoPorProduto?: (codigo: string) => string | undefined,
): EntradaLinha[] {
  const byId = new Map(catalogo.map((s) => [s.id, s]));
  return linhas.map((l) => {
    const s = byId.get(l.subscriptionId);
    if (!s) {
      const d = { ro: 0, semRo: 0, pgto30Ro: 0, pgto30SemRo: 0 };
      return { linhaId: l.id, subscriptionId: l.subscriptionId, partNumber: "—", nome: "Subscrição não encontrada", categoria: "suporte", unidade: "",
        vendaUnitaria: 0, listaUsd: null, listaBrl: null, cambio: params.cambioUsd, descontos: d,
        origemDesconto: { ro: "categoria", semRo: "categoria", pgto30Ro: "categoria", pgto30SemRo: "categoria" },
        codigoProduto: "", tax: null, quantidade: l.quantidade, descontoPerc: l.descontoPerc, permiteQuantidade: true, quantidadeMaxima: null,
        pisoRentabilidadePerc: null, ausente: true, margemPerc: l.margemPerc };
    }
    const r = resolveDescontos(s, params.descontos);
    // SKU fiscal próprio da subscrição; categoria só como reserva se vazio.
    const codigo = (params.academySkuAtivo && SKU_ACADEMY[s.part_number]) || s.codigo_produto?.trim() || params.produtos[s.categoria];
    const descritivoSku = descritivoPorProduto?.(codigo);
    return {
      linhaId: l.id, subscriptionId: s.id, partNumber: s.part_number, nome: s.nome, categoria: s.categoria, unidade: s.unidade,
      vendaUnitaria: Number(s.venda_brl), listaUsd: s.lista_usd == null ? null : Number(s.lista_usd), listaBrl: s.lista_brl == null ? null : Number(s.lista_brl),
      cambio: params.cambioUsd, descontos: { ro: r.ro, semRo: r.semRo, pgto30Ro: r.pgto30Ro, pgto30SemRo: r.pgto30SemRo }, origemDesconto: r.origem,
      ...(s.custo_brl != null ? { custoDireto: Number(s.custo_brl), margemPerc: l.margemPerc ?? params.margemCustoDiretoPerc ?? 30 } : {}),
      ...(s.categoria === "suporte" && s.custo_brl == null ? { publicTenderPerc: params.publicTenderPerc ?? 35 } : {}),
      codigoProduto: codigo, tax: taxPorProduto(codigo), ...(descritivoSku ? { descritivoSku } : {}),
      quantidade: l.quantidade, descontoPerc: l.descontoPerc,
      permiteQuantidade: s.permite_quantidade, quantidadeMaxima: s.quantidade_maxima,
      pisoRentabilidadePerc: s.piso_rentabilidade_perc ?? params.piso[s.categoria],
    };
  });
}

/** Custo unitário em R$ a partir da lista Zabbix. */
export function descontosDoCenario(e: EntradaLinha, cen: CenarioCusto) {
  if (e.custoDireto != null) return { publicTender: false, temRO: false, base: 0, pgto: 0 };
  const publicTender = !!cen.publicTender && e.categoria === "suporte";
  const temRO = cen.temRO && !publicTender;
  return {
    publicTender, temRO,
    base: publicTender ? (e.publicTenderPerc ?? 35) : (temRO ? e.descontos.ro : e.descontos.semRo),
    pgto: cen.pagamento30d ? (temRO ? e.descontos.pgto30Ro : e.descontos.pgto30SemRo) : 0,
  };
}

export function custoUnitario(e: EntradaLinha, cen: CenarioCusto): number {
  if (e.custoDireto != null) return e.custoDireto;
  if (e.custoNegociado) return e.custoNegociado.efetivoBrl;
  const lista = e.listaUsd != null ? e.listaUsd * e.cambio : (e.listaBrl ?? 0);
  const { base, pgto } = descontosDoCenario(e, cen);
  return lista * (1 - base / 100) * (1 - pgto / 100);
}

export interface LinhaResultadoZbx {
  publicTender: boolean;
  temRO: boolean;
  entrada: EntradaLinha;
  listaUnitariaBrl: number; descBasePerc: number; descPgtoPerc: number;
  custoUnitario: number; custoLinha: number; vendaTabela: number;
  descontoEfetivoPerc: number; precoFinal: number;
  rentabilidadePerc: number; comissaoPerc: number; comissaoInstavel: boolean; lucro: number;
  fixos: ChegadaFixos | null;
  erros: string[]; abaixoPiso: boolean;
}

export function computeLinha(e: EntradaLinha, g: GlobaisZbx, tiers: ComissaoTier[]): LinhaResultadoZbx {
  const cen = g.cenario;
  const erros: string[] = [];
  const q = e.quantidade;
  if (e.ausente) erros.push("Subscrição não encontrada no catálogo.");
  if (!Number.isInteger(q) || q < 1) erros.push("Quantidade deve ser um inteiro maior ou igual a 1.");
  else if (!e.permiteQuantidade && q > 1) erros.push("Esta subscrição não permite quantidade maior que 1.");
  else if (e.quantidadeMaxima != null && q > e.quantidadeMaxima) erros.push(`Quantidade acima do limite de ${e.quantidadeMaxima}.`);
  if (!e.ausente && !e.tax) erros.push(`Produto ${e.codigoProduto} sem alíquotas para o município.`);
  if (e.custoNegociado && (!Number.isFinite(e.custoNegociado.efetivoBrl) || e.custoNegociado.efetivoBrl < 0)) erros.push("Custo negociado deve ser um valor válido maior ou igual a zero.");
  const listaUnitariaBrl = e.custoDireto != null ? e.custoDireto : e.listaUsd != null ? e.listaUsd * e.cambio : (e.listaBrl ?? 0);
  const { base: descBasePerc, pgto: descPgtoPerc, publicTender, temRO } = descontosDoCenario(e, cen);
  if (publicTender && (!Number.isFinite(descBasePerc) || descBasePerc < 0 || descBasePerc > 100)) erros.push("Desconto Public Tender deve estar entre 0% e 100%.");
  const cu = custoUnitario(e, cen);
  const descontoEfetivoPerc = 100 * (1 - (1 - (e.descontoPerc || 0) / 100) * (1 - (g.descontoTotalPerc || 0) / 100));
  const base = { entrada: e, listaUnitariaBrl, descBasePerc, descPgtoPerc, publicTender, temRO, custoUnitario: cu, descontoEfetivoPerc };
  if (erros.length) {
    return { ...base, custoLinha: 0, vendaTabela: 0, precoFinal: 0, rentabilidadePerc: 0, comissaoPerc: 0, comissaoInstavel: false, lucro: 0, fixos: null, erros, abaixoPiso: false };
  }
  const custoLinha = cu * q;
  const fixos: ChegadaFixos = { pisPerc: e.tax?.pisPerc ?? 0, cofinsPerc: e.tax?.cofinsPerc ?? 0, issPerc: e.tax?.issPerc ?? 0, irpjCsllPerc: g.irpjCsllPerc, encFinancPerc: g.encFinancPerc, retencaoPerc: g.retencaoPerc };
  let vendaUnit = e.vendaUnitaria;
  if (e.custoDireto != null) {
    vendaUnit = vendaCustoDireto(e.custoDireto, e.margemPerc ?? 0, fixos, tiers, g.comissaoFixaPerc);
    if (!(vendaUnit > 0)) {
      return { ...base, custoLinha: 0, vendaTabela: 0, precoFinal: 0, rentabilidadePerc: 0, comissaoPerc: 0, comissaoInstavel: false, lucro: 0, fixos: null, erros: ["Margem alta demais: a soma dos percentuais chega a 100%."], abaixoPiso: false };
    }
  }
  const vendaTabela = vendaUnit * q;
  const d = decomporVenda(custoLinha, vendaTabela, descontoEfetivoPerc, fixos, tiers, g.comissaoFixaPerc);
  const abaixoPiso = e.pisoRentabilidadePerc != null && d.rentabilidadePerc < e.pisoRentabilidadePerc;
  return { ...base, custoLinha, vendaTabela, precoFinal: d.precoFinal, rentabilidadePerc: d.rentabilidadePerc, comissaoPerc: d.comissaoPerc,
    comissaoInstavel: d.comissaoInstavel, lucro: d.lucro, fixos, erros, abaixoPiso };
}

/** Preço de venda unitário de um SKU de custo direto: markup divisor com a margem informada. */
export function vendaCustoDireto(custo: number, margemPerc: number, f: ChegadaFixos, tiers: ComissaoTier[], comissaoFixa: number | null): number {
  const com = comissaoFixa ?? comissaoFromRent(margemPerc, tiers);
  const sigma = f.pisPerc + f.cofinsPerc + f.issPerc + f.irpjCsllPerc + f.encFinancPerc + f.retencaoPerc + com + margemPerc;
  return sigma < 100 ? custo / (1 - sigma / 100) : 0;
}

export interface CarrinhoZbx {
  linhas: LinhaResultadoZbx[];
  cascataBase: { irpjCsllPerc: number; encFinancPerc: number; retencaoPerc: number; comissaoFixaPerc: number | null };
  custoTotal: number; precoTabelaTotal: number; precoFinalTotal: number; lucroTotal: number;
  rentabilidadePerc: number; temErros: boolean; abaixoPiso: boolean;
}

export function computeCarrinhoZbx(entradas: EntradaLinha[], g: GlobaisZbx, tiers: ComissaoTier[]): CarrinhoZbx {
  const linhas = entradas.map((e) => computeLinha(e, g, tiers));
  const ok = linhas.filter((l) => l.erros.length === 0);
  const sum = (f: (l: LinhaResultadoZbx) => number) => ok.reduce((s, l) => s + f(l), 0);
  const precoFinalTotal = sum((l) => l.precoFinal);
  const lucroTotal = sum((l) => l.lucro);
  return {
    linhas,
    cascataBase: { irpjCsllPerc: g.irpjCsllPerc, encFinancPerc: g.encFinancPerc, retencaoPerc: g.retencaoPerc, comissaoFixaPerc: g.comissaoFixaPerc },
    custoTotal: sum((l) => l.custoLinha), precoTabelaTotal: sum((l) => l.vendaTabela), precoFinalTotal, lucroTotal,
    rentabilidadePerc: precoFinalTotal > 0 ? (lucroTotal / precoFinalTotal) * 100 : 0,
    temErros: linhas.some((l) => l.erros.length > 0), abaixoPiso: ok.some((l) => l.abaixoPiso),
  };
}

// ---------- Snapshot (congelamento da cotação salva) ----------

export interface SnapshotItem {
  custoNegociado?: EntradaLinha["custoNegociado"];
  publicTenderPerc?: number; custoDireto?: number | null; margemPerc?: number;
  linhaId: string; subscriptionId: string; partNumber: string; nome: string; categoria: CategoriaZbx; unidade: string;
  vendaUnitaria: number; listaUsd: number | null; listaBrl: number | null;
  descontos: Descontos; origemDesconto: OrigemDescontos;
  codigoProduto: string; descritivoSku?: string; pisPerc: number | null; cofinsPerc: number | null; issPerc: number | null;
  quantidade: number; descontoPerc: number; permiteQuantidade: boolean; quantidadeMaxima: number | null; pisoRentabilidadePerc: number | null;
}
export interface SnapshotZbx {
  comissaoTiers?: ComissaoTier[];
  versao: number; congeladoEm: string; congeladoPor: string;
  cambio: number; cenario: CenarioCusto; municipio: string;
  comissaoFixaPerc: number | null; retencaoPerc: number; irpjCsllPerc: number; encFinancPerc: number; descontoTotalPerc: number;
  itens: SnapshotItem[];
}

export function congelar(entradas: EntradaLinha[], g: GlobaisZbx, municipio: string, cambio: number, usuario: string, versaoAnterior = 0, agora = new Date(), tiers?: ComissaoTier[]): SnapshotZbx {
  return {
    ...(tiers ? { comissaoTiers: tiers.map(t => ({ ...t })) } : {}),
    versao: versaoAnterior + 1, congeladoEm: agora.toISOString(), congeladoPor: usuario,
    cambio, cenario: { ...g.cenario }, municipio,
    comissaoFixaPerc: g.comissaoFixaPerc, retencaoPerc: g.retencaoPerc, irpjCsllPerc: g.irpjCsllPerc, encFinancPerc: g.encFinancPerc, descontoTotalPerc: g.descontoTotalPerc,
    itens: entradas.filter((e) => !e.ausente).map((e) => ({
      linhaId: e.linhaId, subscriptionId: e.subscriptionId, partNumber: e.partNumber, nome: e.nome, categoria: e.categoria, unidade: e.unidade,
      vendaUnitaria: e.vendaUnitaria, listaUsd: e.listaUsd, listaBrl: e.listaBrl, descontos: { ...e.descontos }, origemDesconto: { ...e.origemDesconto },
      ...(e.publicTenderPerc != null ? { publicTenderPerc: e.publicTenderPerc } : {}),
      ...(e.custoNegociado ? { custoNegociado: { ...e.custoNegociado } } : {}),
      ...(e.custoDireto != null ? { custoDireto: e.custoDireto, margemPerc: e.margemPerc } : {}),
      codigoProduto: e.codigoProduto, ...(e.descritivoSku ? { descritivoSku: e.descritivoSku } : {}), pisPerc: e.tax?.pisPerc ?? null, cofinsPerc: e.tax?.cofinsPerc ?? null, issPerc: e.tax?.issPerc ?? null,
      quantidade: e.quantidade, descontoPerc: e.descontoPerc, permiteQuantidade: e.permiteQuantidade, quantidadeMaxima: e.quantidadeMaxima, pisoRentabilidadePerc: e.pisoRentabilidadePerc,
    })),
  };
}

export function entradasDoSnapshot(s: SnapshotZbx): EntradaLinha[] {
  return s.itens.map((i) => ({
    linhaId: i.linhaId, subscriptionId: i.subscriptionId, partNumber: i.partNumber, nome: i.nome, categoria: i.categoria, unidade: i.unidade,
    vendaUnitaria: i.vendaUnitaria, listaUsd: i.listaUsd, listaBrl: i.listaBrl, cambio: s.cambio,
    descontos: { ...i.descontos }, origemDesconto: { ...i.origemDesconto },
    ...(i.publicTenderPerc != null ? { publicTenderPerc: i.publicTenderPerc } : {}),
    ...(i.custoNegociado ? { custoNegociado: { ...i.custoNegociado } } : {}),
    ...(i.custoDireto != null ? { custoDireto: i.custoDireto, margemPerc: i.margemPerc } : {}),
    codigoProduto: i.codigoProduto, ...(i.descritivoSku ? { descritivoSku: i.descritivoSku } : {}), tax: i.pisPerc == null ? null : { pisPerc: i.pisPerc, cofinsPerc: i.cofinsPerc ?? 0, issPerc: i.issPerc ?? 0 },
    quantidade: i.quantidade, descontoPerc: i.descontoPerc, permiteQuantidade: i.permiteQuantidade, quantidadeMaxima: i.quantidadeMaxima, pisoRentabilidadePerc: i.pisoRentabilidadePerc,
  }));
}

export function globaisDoSnapshot(s: SnapshotZbx): GlobaisZbx {
  return { cenario: { ...s.cenario }, comissaoFixaPerc: s.comissaoFixaPerc, retencaoPerc: s.retencaoPerc, irpjCsllPerc: s.irpjCsllPerc, encFinancPerc: s.encFinancPerc, descontoTotalPerc: s.descontoTotalPerc };
}

/** Linhas do carrinho equivalentes ao snapshot (para reabrir a cotação na tela). */
export const linhasDoSnapshot = (s: SnapshotZbx): LinhaZbx[] => s.itens.map((i) => ({ id: i.linhaId, subscriptionId: i.subscriptionId, quantidade: i.quantidade, descontoPerc: i.descontoPerc, ...(i.margemPerc != null ? { margemPerc: i.margemPerc } : {}) }));

/** Dados comerciais não invalidam as entradas financeiras congeladas. */
export function mesmasEntradas(s: SnapshotZbx, linhas: LinhaZbx[], c: ConfigZbx): boolean {
  if (s.municipio !== c.municipio || s.cenario.temRO !== c.temRO || s.cenario.pagamento30d !== c.pagamento30d) return false;
  if (!!s.cenario.publicTender !== !!c.publicTender) return false;
  if ((s.descontoTotalPerc ?? 0) !== (c.descontoTotalPerc || 0)) return false;
  if (c.encFinancPerc != null && c.encFinancPerc !== s.encFinancPerc) return false;
  if (s.itens.length !== linhas.length) return false;
  return s.itens.every((i, k) => {
    const l = linhas[k];
    const margem = l?.margemPerc ?? (i.custoDireto != null ? i.margemPerc : null);
    return l && l.id === i.linhaId && l.subscriptionId === i.subscriptionId && l.quantidade === i.quantidade && (l.descontoPerc || 0) === (i.descontoPerc || 0) && (margem ?? null) === (i.margemPerc ?? null);
  });
}

/** Só a reavaliação explícita ou uma edição financeira troca o congelamento. */
export function snapshotParaSalvar(
  snapshot: SnapshotZbx | null, linhas: LinhaZbx[], config: ConfigZbx,
  entradas: EntradaLinha[], globais: GlobaisZbx, cambio: number, usuario: string,
  tiers: ComissaoTier[], reavaliar = false,
): SnapshotZbx {
  if (snapshot && mesmasEntradas(snapshot, linhas, config) && !reavaliar) return snapshot;
  return congelar(entradas, globais, config.municipio, cambio, usuario, snapshot?.versao ?? 0, new Date(), tiers);
}

/** O que mudou entre o congelado e o vivo (para o diálogo de reavaliação). */
export function diferencasParametros(snap: SnapshotZbx, vivo: EntradaLinha[], g: GlobaisZbx): string[] {
  const out: string[] = [];
  const cambioVivo = vivo[0]?.cambio;
  if (cambioVivo != null && cambioVivo !== snap.cambio) out.push(`Câmbio ${snap.cambio} → ${cambioVivo}`);
  if (snap.comissaoFixaPerc !== g.comissaoFixaPerc) out.push(`Comissão ${snap.comissaoFixaPerc ?? "escala"} → ${g.comissaoFixaPerc ?? "escala"}`);
  if (snap.retencaoPerc !== g.retencaoPerc) out.push(`Retenção ${snap.retencaoPerc}% → ${g.retencaoPerc}%`);
  if (snap.irpjCsllPerc !== g.irpjCsllPerc) out.push(`IR/CSLL ${snap.irpjCsllPerc}% → ${g.irpjCsllPerc}%`);
  if (snap.encFinancPerc !== g.encFinancPerc) out.push(`Encargos ${snap.encFinancPerc}% → ${g.encFinancPerc}%`);
  if (!!snap.cenario.publicTender !== !!g.cenario.publicTender) out.push("Condição Public Tender alterada");
  for (const e of vivo) {
    const i = snap.itens.find((x) => x.linhaId === e.linhaId);
    if (!i) continue;
    if (i.custoNegociado && !e.custoNegociado) out.push(`${e.partNumber}: reavaliar substitui o custo negociado pelo custo do catálogo`);
    if (g.cenario.publicTender && e.categoria === "suporte" && (i.publicTenderPerc ?? 35) !== e.publicTenderPerc) out.push(`${e.partNumber}: Public Tender ${i.publicTenderPerc ?? 35}% → ${e.publicTenderPerc}%`);
    if (JSON.stringify(i.descontos) !== JSON.stringify(e.descontos)) out.push(`${e.partNumber}: descontos alterados`);
    if ((i.custoDireto ?? null) !== (e.custoDireto ?? null)) out.push(`${e.partNumber}: custo alterado`);
    if (i.vendaUnitaria !== e.vendaUnitaria) out.push(`${e.partNumber}: venda alterada`);
    if (i.listaUsd !== e.listaUsd || i.listaBrl !== e.listaBrl) out.push(`${e.partNumber}: lista alterada`);
    if (i.codigoProduto !== e.codigoProduto) out.push(`${e.partNumber}: código de produto ${i.codigoProduto} → ${e.codigoProduto}`);
    if (i.pisPerc !== (e.tax?.pisPerc ?? null) || i.cofinsPerc !== (e.tax?.cofinsPerc ?? null) || i.issPerc !== (e.tax?.issPerc ?? null)) out.push(`${e.partNumber}: alíquotas alteradas`);
  }
  return out;
}

/** Próximo código ITS-ZBX-AAAAMMDD-NNN. */
export function proximoCodigoZBX(existentes: (string | null)[], hoje = new Date()): string {
  const d = `${hoje.getFullYear()}${String(hoje.getMonth() + 1).padStart(2, "0")}${String(hoje.getDate()).padStart(2, "0")}`;
  const prefixo = `ITS-ZBX-${d}-`;
  const max = existentes.reduce((m, c) => (c?.startsWith(prefixo) ? Math.max(m, Number(c.slice(prefixo.length)) || 0) : m), 0);
  return `${prefixo}${String(max + 1).padStart(3, "0")}`;
}
