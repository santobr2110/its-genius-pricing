// Motor puro do Smart Flow · Gestão de Backup (fase C1): custo por servidor protegido + cascata do Smart ITO.
import { cascataNucleo, REGRA_SMART_ITO, type CascataPercs } from "@/lib/pricing/cascata";
import { classificaPorte, type ObsFaixaVolume, type PorteAmbiente } from "@/lib/custoObservabilidadeNiveis";

export type StatusBkp = "planilha" | "simulado" | "a_confirmar" | "decisao" | "reuso" | "proposta" | "confirmado";
export interface BkpParamRow {
  key: string; label: string; value: unknown; tipo: "number" | "percent" | "text" | "json";
  status: StatusBkp; descricao: string | null; ordem: number;
}
export interface BkpRotina {
  id: string; nome: string; frequencia: string; execucoes_mes: number; horas_execucao: number;
  abrangencia: "ambiente" | "individual"; automatizada: boolean; ativo: boolean; ordem: number; status: StatusBkp;
}

export interface BkpParams {
  pesoUmProtegido: number; nvpsProtegido: number; pesoUmServidorBackup: number; nvpsServidorBackup: number;
  taxaChamadosProtegido: number; minutosPorChamadoN1: number; custoHoraN1: number; custoHoraN3: number; custoProxy: number;
  horasN3Min: number; horasN3Max: number; fatorRotinaAutomatizadaPerc: number; pisoMensalVenda: number;
  rentabilidadePadraoPerc: number; irpjCsllConvencao: string; comissaoPerc: number; encFinancPerc: number;
  produtoPadrao: string; municipioPadrao: string;
  fatorPlataformaM1: number; pisoManutencaoM1: number; faixasUmM1: ObsFaixaVolume[]; portes: PorteAmbiente[];
}

/** Chave do parâmetro em bkp_params para cada campo de BkpParams. */
export const CHAVE_PARAM: Record<keyof BkpParams, string> = {
  pesoUmProtegido: "peso_um_protegido", nvpsProtegido: "nvps_protegido", pesoUmServidorBackup: "peso_um_servidor_backup",
  nvpsServidorBackup: "nvps_servidor_backup", taxaChamadosProtegido: "taxa_chamados_protegido", minutosPorChamadoN1: "minutos_por_chamado_n1",
  custoHoraN1: "custo_hora_n1", custoHoraN3: "custo_hora_n3", custoProxy: "custo_proxy", horasN3Min: "horas_n3_min", horasN3Max: "horas_n3_max",
  fatorRotinaAutomatizadaPerc: "fator_rotina_automatizada_perc", pisoMensalVenda: "piso_mensal_venda", rentabilidadePadraoPerc: "rentabilidade_padrao_perc",
  irpjCsllConvencao: "irpj_csll_convencao", comissaoPerc: "comissao_perc", encFinancPerc: "encargos_financeiros_perc",
  produtoPadrao: "produto_padrao", municipioPadrao: "municipio_padrao", fatorPlataformaM1: "fator_plataforma_m1",
  pisoManutencaoM1: "piso_manutencao_m1", faixasUmM1: "faixas_um_m1", portes: "portes",
};

const TEXTO: (keyof BkpParams)[] = ["irpjCsllConvencao", "produtoPadrao", "municipioPadrao"];
const LISTA: (keyof BkpParams)[] = ["faixasUmM1", "portes"];
const OPCIONAL: (keyof BkpParams)[] = ["produtoPadrao"];

/** Lê bkp_params. Sem valores embutidos: parâmetro ausente ou inválido gera erro (o cadastro é a única fonte). */
export function paramsFromRows(rows: { key: string; value: unknown }[]): BkpParams {
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as Record<keyof BkpParams, unknown>;
  for (const campo of Object.keys(CHAVE_PARAM) as (keyof BkpParams)[]) {
    const key = CHAVE_PARAM[campo], v = m.get(key);
    const erro = () => new Error(`Parâmetro do Smart Flow · Gestão de Backup ausente ou inválido: ${key}`);
    if (TEXTO.includes(campo)) {
      const s = typeof v === "string" ? v.trim() : "";
      if (!s && !OPCIONAL.includes(campo)) throw erro();
      out[campo] = s;
    } else if (LISTA.includes(campo)) {
      if (!Array.isArray(v) || v.length === 0) throw erro();
      out[campo] = v;
    } else {
      if (v === null || v === undefined || String(v).trim() === "" || !Number.isFinite(Number(v))) throw erro();
      out[campo] = Number(v);
    }
  }
  return out as unknown as BkpParams;
}

export interface EntradaBkp {
  /** Servidores protegidos (inteiro ≥ 1). */
  protegidos: number;
  /** Servidores da infraestrutura de backup a monitorar (inteiro ≥ 0). */
  servidoresBackup: number;
  /** Só informativo. */
  ferramenta: string;
  qtdProxies: number;
  horasN3: number;
}
export const ENTRADA_BKP_PADRAO: EntradaBkp = { protegidos: 1, servidoresBackup: 1, ferramenta: "", qtdProxies: 1, horasN3: 0 };

const inteiro = (n: unknown, min: number) => Math.max(min, Math.floor(Number.isFinite(Number(n)) ? Number(n) : min));

/** Entradas dentro dos limites do documento (P ≥ 1, S ≥ 0, proxies ≥ 1, horas N3 na faixa dos parâmetros). */
export function normalizarEntrada(e: Partial<EntradaBkp>, p: Pick<BkpParams, "horasN3Min" | "horasN3Max">): EntradaBkp {
  const h = Number.isFinite(Number(e.horasN3)) ? Number(e.horasN3) : 0;
  return {
    protegidos: inteiro(e.protegidos, 1), servidoresBackup: inteiro(e.servidoresBackup, 0), ferramenta: String(e.ferramenta ?? ""),
    qtdProxies: inteiro(e.qtdProxies, 1), horasN3: Math.min(Math.max(h, p.horasN3Min), Math.max(p.horasN3Min, p.horasN3Max)),
  };
}

export interface RotinaCalculada { id: string; nome: string; frequencia: string; automatizada: boolean; horasMes: number; custo: number }
export interface ResultadoBkp {
  entrada: EntradaBkp;
  um: number; nvps: number; porte: PorteAmbiente;
  custoFaixas: number; custoMonit: number; custoProxy: number;
  chamadosN1: number; custoN1: number;
  rotinas: RotinaCalculada[]; horasRotinas: number; custoRotinas: number;
  custoN3: number; custoTotal: number;
  percs: CascataPercs; totalEncargosPerc: number; valores: CascataPercs;
  pvCalculado: number; pv: number; pisoAplicado: boolean; precoPorProtegido: number; markup: number;
  /** Margem (% do preço) que sobra com o preço cobrado; igual ao ROI-alvo quando o piso não é aplicado. */
  margemEfetivaPerc: number;
  /** True quando Σ% ≥ 100 (não há preço possível). */
  invalido: boolean;
}

/** Mesma regra de faixas marginais de computeCustoObservabilidadeNiveis. */
export function custoFaixasMarginais(um: number, faixas: ObsFaixaVolume[]): number {
  return faixas.reduce((s, f) => s + Math.max(0, Math.min(um, f.ate) - f.de) * (f.custoBaseUM || 0), 0);
}

/** Cascata invertida: margem que resta em `pv` depois do custo e dos demais percentuais. */
export function margemEfetiva(custo: number, pv: number, percs: CascataPercs): number {
  if (!(pv > 0)) return 0;
  const outros = percs.pis + percs.cofins + percs.iss + percs.comissao + percs.irpjCsll + percs.encFinanc;
  return 100 - outros - (custo / pv) * 100;
}

export function calcularBackup(entradaBruta: Partial<EntradaBkp>, p: BkpParams, rotinasCatalogo: BkpRotina[], percs: CascataPercs): ResultadoBkp {
  const entrada = normalizarEntrada(entradaBruta, p);
  const P = entrada.protegidos, S = entrada.servidoresBackup;
  const um = P * p.pesoUmProtegido + S * p.pesoUmServidorBackup;
  const nvps = P * p.nvpsProtegido + S * p.nvpsServidorBackup;
  const porte = classificaPorte(nvps, p.portes);
  const custoFaixas = custoFaixasMarginais(um, p.faixasUmM1);
  const custoMonit = (custoFaixas * p.fatorPlataformaM1 + p.pisoManutencaoM1 * um) * porte.fatorCarga;
  const custoProxy = entrada.qtdProxies * p.custoProxy;
  const chamadosN1 = P * p.taxaChamadosProtegido;
  const custoN1 = chamadosN1 * (p.minutosPorChamadoN1 / 60) * p.custoHoraN1;
  const rotinas: RotinaCalculada[] = rotinasCatalogo.filter((r) => r.ativo).sort((a, b) => a.ordem - b.ordem).map((r) => {
    const mult = r.abrangencia === "individual" ? P : 1;
    const fa = r.automatizada ? p.fatorRotinaAutomatizadaPerc / 100 : 1;
    const horasMes = Number(r.execucoes_mes) * mult * Number(r.horas_execucao) * fa;
    return { id: r.id, nome: r.nome, frequencia: r.frequencia, automatizada: r.automatizada, horasMes, custo: horasMes * p.custoHoraN3 };
  });
  const horasRotinas = rotinas.reduce((s, r) => s + r.horasMes, 0);
  const custoRotinas = rotinas.reduce((s, r) => s + r.custo, 0);
  const custoN3 = entrada.horasN3 * p.custoHoraN3;
  const custoTotal = custoMonit + custoProxy + custoN1 + custoRotinas + custoN3;

  const c = cascataNucleo(custoTotal, percs, REGRA_SMART_ITO);
  const invalido = c.totalEncargosPerc >= 100;
  const pvCalculado = c.precoVenda;
  const pv = invalido ? 0 : Math.max(pvCalculado, p.pisoMensalVenda);
  const pisoAplicado = pv > pvCalculado;
  const valores = {} as CascataPercs;
  for (const k of Object.keys(c.percs) as (keyof CascataPercs)[]) valores[k] = (pv * c.percs[k]) / 100;
  const margemEfetivaPerc = margemEfetiva(custoTotal, pv, c.percs);
  valores.lucro = (pv * margemEfetivaPerc) / 100;
  return {
    entrada, um, nvps, porte, custoFaixas, custoMonit, custoProxy, chamadosN1, custoN1, rotinas, horasRotinas, custoRotinas, custoN3, custoTotal,
    percs: c.percs, totalEncargosPerc: c.totalEncargosPerc, valores,
    pvCalculado, pv, pisoAplicado, precoPorProtegido: pv / P, markup: custoTotal > 0 ? pv / custoTotal : 0, margemEfetivaPerc, invalido,
  };
}

// ---------- Valores provisórios ----------

export type ParcelaBkp = "monit" | "proxy" | "n1" | "rotinas" | "n3" | "piso" | "cascata";
const USO: Record<ParcelaBkp, (keyof BkpParams)[]> = {
  monit: ["pesoUmProtegido", "nvpsProtegido", "pesoUmServidorBackup", "nvpsServidorBackup", "fatorPlataformaM1", "pisoManutencaoM1", "faixasUmM1", "portes"],
  proxy: ["custoProxy"],
  n1: ["taxaChamadosProtegido", "minutosPorChamadoN1", "custoHoraN1"],
  rotinas: ["custoHoraN3", "fatorRotinaAutomatizadaPerc"],
  n3: ["custoHoraN3"],
  piso: ["pisoMensalVenda"],
  cascata: ["rentabilidadePadraoPerc", "comissaoPerc", "encFinancPerc"],
};
export const AVISO_PROVISORIO = "valor provisório — aguardando calibração de Operações";

/** Parcelas que usam algum parâmetro (ou rotina ativa) com status "a_confirmar". */
export function parcelasProvisorias(rows: { key: string; status: string }[], rotinas: Pick<BkpRotina, "ativo" | "status">[]): Record<ParcelaBkp, boolean> {
  const pend = new Set(rows.filter((r) => r.status === "a_confirmar").map((r) => r.key));
  const out = {} as Record<ParcelaBkp, boolean>;
  for (const parc of Object.keys(USO) as ParcelaBkp[]) out[parc] = USO[parc].some((campo) => pend.has(CHAVE_PARAM[campo]));
  if (rotinas.some((r) => r.ativo && r.status === "a_confirmar")) out.rotinas = true;
  return out;
}
