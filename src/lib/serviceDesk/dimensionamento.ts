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
export function resolveRegime(modalidade: string, itsm: string, exclusividade: string): RegimeCusto {
  if (modalidade !== "Remoto") return "Dedicado";
  if (exclusividade === "Dedicado") return "Dedicado";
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
  // Sem volume remoto não há fila: o piso do Erlang (que devolve 1 agente para volume 0) não cria time.
  if (e.volDiurno + e.volNoturno === 0) return { capacidadeMensalFTE: cap, erlangDiurno, erlangNoturno, fteVolume: 0, fteCobrado: 0, fracaoPosto: 0, fte12x36: 0, reforco: 0, custoN1Base: 0, custoN1: 0 };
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
  // Dedicado custa o time integral (sem fator); Presencial puro zera porque o volume remoto é zero.
  const custoN1 = e.regime === "Semidedicado" ? custoN1Base * e.fatorPenalizacao : custoN1Base;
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

// ---- Sites presenciais (SD5). Sem piso de Erlang no campo; único arredondamento é o headcount inteiro.
export interface SiteEntrada { nome: string; volumeDiurno: number; volumeNoturno: number }
export interface EntradaSites {
  presencialAtivo: boolean; janela: JanelaSd; sites: SiteEntrada[];
  capacidadeCampoMes: number; diasUteis: number; horasTurno: number; horasNoturnas: number; diasCorridos: number;
  custoCampo8x5: number; custoCampo12x36: number;
}
export interface SiteDimensionado extends SiteEntrada { credito: number; volumeBase: number; fte: number; custo: number }
export interface ResultadoSites {
  sites: SiteDimensionado[]; capacidadeNoturnaPosto: number; capacidadeDiurnaPosto: number; creditoDiurnoPool: number;
  volumeNoturnoTotal: number; custoDiurno: number;
  postosNoturnos: number; fte12x36: number; custoNoturnoCompartilhado: number; custoSites: number;
}

/** Base do site por janela: Comercial e 24x7 → só o diurno; Estendida → diurno + noturno. Em 24x7 a madrugada vai para um pool 12x36 único e compartilhado, cuja rotação diurna é creditada aos sites, rateada pelo volume diurno (SD12); em Comercial a madrugada não é coberta nem custeada (ver alerta madrugadaDescoberta). Sem lógica de transbordo: o rateio proporcional garante que um site só zera se todos zerarem. */
export function dimensionarSites(e: EntradaSites): ResultadoSites {
  const vazio: ResultadoSites = { sites: [], capacidadeNoturnaPosto: 0, capacidadeDiurnaPosto: 0, creditoDiurnoPool: 0, volumeNoturnoTotal: 0, custoDiurno: 0, postosNoturnos: 0, fte12x36: 0, custoNoturnoCompartilhado: 0, custoSites: 0 };
  if (!e.presencialAtivo) return vazio;
  const chamadosPorHora = e.capacidadeCampoMes / (e.diasUteis * e.horasTurno);
  const capacidadeNoturnaPosto = chamadosPorHora * e.horasNoturnas * e.diasCorridos;
  const capacidadeDiurnaPosto = chamadosPorHora * (24 - e.horasNoturnas) * e.diasCorridos;
  // 1. O pool noturno vem primeiro: o crédito diurno depende dele.
  const volumeNoturnoTotal = e.sites.reduce((a, s) => a + s.volumeNoturno, 0);
  const postosNoturnos = e.janela !== "24x7" || volumeNoturnoTotal === 0 ? 0 : Math.max(1, Math.ceil(volumeNoturnoTotal / capacidadeNoturnaPosto));
  // 2. Capacidade diurna que a rotação 12x36 já entrega — paga, logo creditada.
  const creditoDiurnoPool = postosNoturnos * capacidadeDiurnaPosto;
  const volumeDiurnoTotal = e.sites.reduce((a, s) => a + s.volumeDiurno, 0);
  // 3. Cada site abate sua fatia do crédito, rateada pelo volume diurno.
  const sites: SiteDimensionado[] = e.sites.map((s) => {
    const bruta = e.janela === "Estendida" ? s.volumeDiurno + s.volumeNoturno : s.volumeDiurno;
    const credito = volumeDiurnoTotal === 0 ? 0 : creditoDiurnoPool * (s.volumeDiurno / volumeDiurnoTotal);
    const volumeBase = Math.max(0, bruta - credito);
    const fte = volumeBase === 0 ? 0 : Math.ceil(volumeBase / e.capacidadeCampoMes);
    return { ...s, credito, volumeBase, fte, custo: fte * e.custoCampo8x5 };
  });
  const custoDiurno = sites.reduce((a, s) => a + s.custo, 0);
  const custoNoturnoCompartilhado = postosNoturnos * 2 * e.custoCampo12x36 + postosNoturnos * 2 * e.custoCampo8x5;
  return { sites, capacidadeNoturnaPosto, capacidadeDiurnaPosto, creditoDiurnoPool, volumeNoturnoTotal, custoDiurno, postosNoturnos, fte12x36: postosNoturnos * 4, custoNoturnoCompartilhado, custoSites: custoDiurno + custoNoturnoCompartilhado };
}

/** Gates efetivos: Presencial zera o volume remoto e força presencial; Remoto desliga presencial. */
export function normalizarGatesSd<G extends { modalidade: string; volumeDiurno: number; volumeNoturno: number; presencialAtivo: boolean }>(g: G): G {
  if (g.modalidade === "Presencial") return { ...g, volumeDiurno: 0, volumeNoturno: 0, presencialAtivo: true };
  if (g.modalidade === "Remoto") return { ...g, presencialAtivo: false };
  return g;
}

/** O que normalizarGatesSd descarta do state bruto — a tela mostra sem reimplementar a regra. */
export function gatesDescartadosSd<G extends { modalidade: string; volumeDiurno: number; volumeNoturno: number; presencialAtivo: boolean }>(g: G) {
  const n = normalizarGatesSd(g);
  return {
    volumeRemotoDescartado: (g.volumeDiurno + g.volumeNoturno) - (n.volumeDiurno + n.volumeNoturno),
    presencialForcado: n.presencialAtivo !== g.presencialAtivo ? n.presencialAtivo : null,
  };
}
