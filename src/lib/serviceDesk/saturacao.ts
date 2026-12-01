import { capacidadesPosto24x7, normalizarGatesSd, type JanelaSd, type RegimeCusto, type ResultadoN1, type ResultadoSites, type SiteDimensionado } from "./dimensionamento";
import { sdNum, type GatesCalcSd, type ResultadoCalculoSd } from "./calculo";

export interface SaturacaoSd {
  unidade: "posto" | "fte";
  necessidade: number;
  alocado: number;
  folga: number;
  saturacao: number | null;
}

export function saturacaoN1(e: {
  janela: JanelaSd; n1: ResultadoN1; volDiurno: number; volNoturno: number;
  diasUteis: number; horasTurno: number; horasNoturnas: number; diasCorridos: number;
}): SaturacaoSd {
  const noturna = e.janela === "24x7";
  const capacidade = noturna ? capacidadesPosto24x7({ ...e, capacidadeMensalFTE: e.n1.capacidadeMensalFTE }).capacidadeNoturna : 0;
  const necessidade = noturna ? (capacidade > 0 ? e.volNoturno / capacidade : 0) : e.n1.fteVolume;
  const alocado = noturna ? e.n1.fracaoPosto : e.n1.fteCobrado;
  return { unidade: noturna ? "posto" : "fte", necessidade, alocado, folga: Math.max(0, alocado - necessidade), saturacao: alocado > 0 ? necessidade / alocado : null };
}

export function saturacaoSite(s: SiteDimensionado, capacidadeCampoMes: number): number | null {
  if (s.fte === 0) return null;
  const capacidade = s.fte * capacidadeCampoMes;
  return capacidade > 0 ? s.volumeBase / capacidade : null;
}

/** Ocupação real do pool: demanda noturna mais a diurna que ele absorve, sobre a capacidade total do posto. */
export function saturacaoPoolNoturno(st: ResultadoSites): number | null {
  if (st.postosNoturnos === 0) return null;
  const diurnoAbsorvido = Math.min(st.sites.reduce((a, s) => a + s.volumeDiurno, 0), st.creditoDiurnoPool);
  const capacidadeTotal = st.postosNoturnos * (st.capacidadeNoturnaPosto + st.capacidadeDiurnaPosto);
  return (st.volumeNoturnoTotal + diurnoAbsorvido) / capacidadeTotal;
}

export function composicaoTimeSd(e: { regime: RegimeCusto; janela: JanelaSd; n1: ResultadoN1; sites: ResultadoSites }) {
  const fteN1 = e.janela === "24x7" ? e.n1.fte12x36 + e.n1.reforco : e.n1.fteCobrado;
  const fteSites = e.sites.sites.reduce((s, site) => s + site.fte, 0);
  const pessoasCampo = fteSites + e.sites.fte12x36;
  return { fteN1, fteSites, pessoasCampo, headcountFisico: Math.ceil(fteN1) + pessoasCampo };
}

/** Presentation-only derivations. Never feed these rounded people counts back into pricing. */
export function montarPainelOperacionalSd(calc: ResultadoCalculoSd, gates: GatesCalcSd, params: Record<string, unknown>) {
  const g = normalizarGatesSd(gates);
  const janela = g.janela as JanelaSd;
  const capacidadeCampoMes = sdNum(params, "campo.capacidadeChamadosMes");
  const saturacao = saturacaoN1({ janela, n1: calc.n1, volDiurno: g.volumeDiurno, volNoturno: g.volumeNoturno,
    diasUteis: sdNum(params, "operacao.diasUteis"), horasTurno: sdNum(params, "operacao.horasTurno"),
    horasNoturnas: sdNum(params, "operacao.horasNoturnas"), diasCorridos: sdNum(params, "operacao.diasCorridos") });
  return {
    janela, presencialAtivo: g.presencialAtivo, saturacao,
    time: composicaoTimeSd({ regime: calc.regime, janela, n1: calc.n1, sites: calc.sites }),
    chamadosMes: g.volumeDiurno + g.volumeNoturno + calc.sites.sites.reduce((s, site) => s + site.volumeDiurno + site.volumeNoturno, 0),
    tmeAlvoSegundos: sdNum(params, "sla.tmeAlvoSegundos"), agentesPico: janela === "24x7" ? Math.max(calc.n1.erlangDiurno, calc.n1.erlangNoturno) : calc.n1.erlangDiurno,
    pessoasN1Noturno: calc.n1.fracaoPosto * 2, pessoasN1Rotacao: calc.n1.fracaoPosto * 2,
    pessoasCampoNoturno: calc.sites.postosNoturnos * 2, pessoasCampoRotacao: calc.sites.postosNoturnos * 2,
    sites: calc.sites.sites.map((site) => ({ ...site, capacidade: site.fte * capacidadeCampoMes, saturacao: saturacaoSite(site, capacidadeCampoMes) })),
    poolNoturno: saturacaoPoolNoturno(calc.sites),
    creditoDiurnoPool: calc.sites.creditoDiurnoPool,
    plantaoRegional: calc.sites.postosNoturnos > 0 && calc.sites.sites.filter((site) => site.volumeNoturno > 0).length > 1,
    capacidadePoolNoturno: calc.sites.postosNoturnos * calc.sites.capacidadeNoturnaPosto,
  };
}

export function faixaSaturacaoSd(saturacao: number) {
  return saturacao < 0.4 ? "Folga grande — vale conversa comercial" : saturacao < 0.7 ? "Folga esperada em fila exclusiva" : "Alocação saudável";
}

export function iconesPessoasSd(pessoas: number) {
  return Array.from({ length: Math.min(16, Math.ceil(Math.max(0, pessoas))) }, (_, i) => i);
}