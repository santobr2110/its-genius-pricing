import { cascataNucleo, REGRA_SERVICE_DESK, type CascataPercs } from "@/lib/pricing/cascata";
import { agentesMinimos } from "./erlang";

// Motor puro do Smart Service Desk: recebe custos por posição já resolvidos; sem arredondamento intermediário.

export function capacidadeMensalFTE(p: { diasUteis: number; horasTurno: number; ocupacao: number; ahtMinutos: number }): number {
  return (p.diasUteis * p.horasTurno * p.ocupacao) / (p.ahtMinutos / 60);
}

export function capacidadesPosto24x7(p: { capacidadeMensalFTE: number; diasUteis: number; horasTurno: number; horasNoturnas: number; diasCorridos: number }) {
  const chamadosPorHora = p.capacidadeMensalFTE / p.diasUteis / p.horasTurno;
  return {
    chamadosPorHora,
    capacidadeNoturna: chamadosPorHora * p.horasNoturnas * p.diasCorridos,
    capacidadeDiurna: chamadosPorHora * (24 - p.horasNoturnas) * p.diasCorridos,
  };
}

export function custoPorPosicao(p: { salarioBase: number; adicionalNoturno: number; encargos: number; beneficios: number; gestaoSupervisao: number; equipamentos: number }): number {
  return (p.salarioBase * (1 + p.adicionalNoturno) * (1 + p.encargos) + p.beneficios) * (1 + p.gestaoSupervisao) + p.equipamentos;
}

export type RegimeCusto = "Pool" | "Semidedicado" | "Dedicado";
export function resolveRegime(modalidade: string, itsm: string): RegimeCusto {
  if (modalidade !== "Remoto") return "Dedicado";
  if (itsm === "Cliente sem integracao") return "Semidedicado";
  return "Pool";
}

export type JanelaSd = "Comercial" | "Estendida" | "24x7";

export interface EntradaN1 {
  regime: RegimeCusto; janela: JanelaSd; volDiurno: number; volNoturno: number;
  diasUteis: number; horasTurno: number; horasNoturnas: number; diasCorridos: number;
  ocupacao: number; ahtMinutos: number; percPico: number; tmeAlvoSegundos: number;
  custoPosicao8x5: number; custoPosicao12x36: number; fatorPenalizacao: number;
}

export interface ResultadoN1 {
  capacidadeMensalFTE: number; erlangDiurno: number; erlangNoturno: number;
  fteVolume: number; fteCobrado: number; fracaoPosto: number; fte12x36: number; reforco: number;
  custoN1Base: number; custoN1: number;
}

/** Dimensiona o N1. Em Pool o piso do Erlang NÃO se aplica (presença compartilhada) — regra presente nos três pontos abaixo. */
export function dimensionarN1(e: EntradaN1): ResultadoN1 {
  const cap = capacidadeMensalFTE(e);
  const erl = (v: number) => agentesMinimos({ volumeMensal: v, diasCorridos: e.diasCorridos, percPico: e.percPico, ahtSegundos: e.ahtMinutos * 60, tmeAlvoSegundos: e.tmeAlvoSegundos });
  const erlangDiurno = erl(e.volDiurno);
  const erlangNoturno = erl(e.volNoturno);
  const pool = e.regime === "Pool";
  let fteVolume = 0, fteCobrado = 0, fracaoPosto = 0, reforco = 0, custoN1Base: number;
  if (e.janela === "24x7") {
    const c = capacidadesPosto24x7({ capacidadeMensalFTE: cap, diasUteis: e.diasUteis, horasTurno: e.horasTurno, horasNoturnas: e.horasNoturnas, diasCorridos: e.diasCorridos });
    // (2) fração de posto
    fracaoPosto = pool ? e.volNoturno / c.capacidadeNoturna : Math.max(e.volNoturno / c.capacidadeNoturna, erlangNoturno / 2);
    const remanescente = Math.max(0, e.volDiurno - fracaoPosto * c.capacidadeDiurna);
    // (3) reforço 8x5
    reforco = pool ? remanescente / cap : Math.max(remanescente / cap, erlangDiurno - fracaoPosto * 2, 0);
    custoN1Base = fracaoPosto * 2 * e.custoPosicao12x36 + fracaoPosto * 2 * e.custoPosicao8x5 + reforco * e.custoPosicao8x5;
  } else {
    // (1) FTE vinculante
    fteVolume = (e.janela === "Comercial" ? e.volDiurno : e.volDiurno + e.volNoturno) / cap;
    fteCobrado = pool ? fteVolume : Math.max(fteVolume, erlangDiurno);
    custoN1Base = fteCobrado * e.custoPosicao8x5;
  }
  const custoN1 = e.regime === "Pool" ? custoN1Base : e.regime === "Semidedicado" ? custoN1Base * e.fatorPenalizacao : 0; // Dedicado: custo migra para Sites
  return { capacidadeMensalFTE: cap, erlangDiurno, erlangNoturno, fteVolume, fteCobrado, fracaoPosto, fte12x36: fracaoPosto * 4, reforco, custoN1Base, custoN1 };
}

export function custoFixoContrato(p: { custoPosicaoN2: number; diasUteis: number; horasTurno: number; horasGestao: number; horasRelatorio: number; licencaItsm: number }): number {
  const custoHoraGestao = p.custoPosicaoN2 / (p.diasUteis * p.horasTurno);
  return (p.horasGestao + p.horasRelatorio) * custoHoraGestao + p.licencaItsm;
}

export interface EntradaComposicao {
  custoN1: number; custoN2Rateio: number; rotinasAvancado: number; custoSites: number;
  custoEndpoint: number; custoVisitas: number; custoFixoContrato: number;
  percs: CascataPercs; pisoComercial: number;
}

export function comporPreco(e: EntradaComposicao) {
  const custoTotal = e.custoN1 + e.custoN2Rateio + e.rotinasAvancado + e.custoSites + e.custoEndpoint + e.custoVisitas + e.custoFixoContrato;
  const c = cascataNucleo(custoTotal, e.percs, REGRA_SERVICE_DESK);
  return { custoTotal, precoCascata: c.precoVenda, preco: Math.max(c.precoVenda, e.pisoComercial), sigma: c.totalEncargosPerc };
}

/** Demanda do pool N2: escalonamento do volume + rotinas Base, ao custo por chamado do N2 (uma única parcela). */
export function custoPoolN2(p: { volumeTotal: number; percEscalonamento: number; rotinasBaseChamadosEquiv: number; custoPorChamadoN2: number }): { demandaChamados: number; custo: number } {
  const demandaChamados = p.volumeTotal * p.percEscalonamento + p.rotinasBaseChamadosEquiv;
  return { demandaChamados, custo: demandaChamados * p.custoPorChamadoN2 };
}

/** Custo de uma visita presencial agendada: mão de obra mais translado. */
export function custoPorVisita(p: { custoPosicaoPresencial8x5: number; diasUteis: number; horasTurno: number; duracaoHoras: number; translado: number }): number {
  return p.duracaoHoras * (p.custoPosicaoPresencial8x5 / (p.diasUteis * p.horasTurno)) + p.translado;
}
