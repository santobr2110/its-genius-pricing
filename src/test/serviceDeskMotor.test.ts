import { describe, expect, it } from "vitest";
import { agentesMinimos, intensidadeTrafego } from "@/lib/serviceDesk/erlang";
import { demandaRotinas, type RotinaCatalogo } from "@/lib/serviceDesk/rotinas";
import { custoEndpoint } from "@/lib/serviceDesk/endpoint";
import { custoPoolN2, custoPorVisita, capacidadeMensalFTE, capacidadesPosto24x7, comporPreco, custoFixoContrato, custoPorPosicao, dimensionarN1, resolveRegime, type JanelaSd, type RegimeCusto } from "@/lib/serviceDesk/dimensionamento";

// Valores de referência da planilha validada (Prompt SD2 §3–4). Não ajustar os esperados.
const BASE = { diasUteis: 22, horasTurno: 8, horasNoturnas: 8, diasCorridos: 30, ocupacao: 0.75, ahtMinutos: 15, percPico: 0.25, tmeAlvoSegundos: 40, fatorPenalizacao: 1.3 };
const pos = (salarioBase: number, adicionalNoturno: number) => custoPorPosicao({ salarioBase, adicionalNoturno, encargos: 0.66, beneficios: 1381.52, gestaoSupervisao: 0.05, equipamentos: 350 });
const C12 = pos(2500, 0.4), C8 = pos(2500, 0), CN2 = pos(3221.73, 0);
const FIXO = custoFixoContrato({ custoPosicaoN2: CN2, diasUteis: 22, horasTurno: 8, horasGestao: 8, horasRelatorio: 6, licencaItsm: 200 });
const PERCS = { pis: 0, cofins: 0, iss: 0, comissao: 0, irpjCsll: 0, encFinanc: 0, lucro: 43.27 }; // divisor 0,5673
const cent = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.01);
const fr = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-6);

function caso(regime: RegimeCusto, janela: JanelaSd, volDiurno: number, volNoturno = 0, custoSites = 0) {
  const n1 = dimensionarN1({ ...BASE, regime, janela, volDiurno, volNoturno, custoPosicao8x5: C8, custoPosicao12x36: C12 });
  const p = comporPreco({ custoN1: n1.custoN1, custoN2Rateio: 0, rotinasAvancado: 0, custoSites, custoEndpoint: 0, custoVisitas: 0, custoFixoContrato: FIXO, percs: PERCS, pisoComercial: 0 });
  return { ...n1, ...p };
}

describe("Erlang", () => {
  it.each([[48, 0.1, 2], [300, 0.625, 3], [900, 1.875, 5], [500, 1.041667, 4], [600, 1.25, 4], [720, 1.5, 4]])("volume %d", (v, a, n) => {
    const p = { volumeMensal: v, diasCorridos: 30, percPico: 0.25, ahtSegundos: 900 };
    expect(Math.abs(intensidadeTrafego(p) - a)).toBeLessThan(1e-6);
    expect(agentesMinimos({ ...p, tmeAlvoSegundos: 40 })).toBe(n);
  });
  it("volume 0 devolve 1", () => expect(agentesMinimos({ volumeMensal: 0, diasCorridos: 30, percPico: 0.25, ahtSegundos: 900, tmeAlvoSegundos: 40 })).toBe(1));
});

describe("Capacidade e custo por posição", () => {
  it("capacidades", () => {
    const cap = capacidadeMensalFTE({ diasUteis: 22, horasTurno: 8, ocupacao: 0.75, ahtMinutos: 15 });
    fr(cap, 528);
    const c = capacidadesPosto24x7({ capacidadeMensalFTE: cap, diasUteis: 22, horasTurno: 8, horasNoturnas: 8, diasCorridos: 30 });
    fr(c.chamadosPorHora, 3); fr(c.capacidadeNoturna, 720); fr(c.capacidadeDiurna, 1440);
  });
  it("custos por posição e fixo", () => { cent(C12, 7901.096); cent(C8, 6158.096); cent(CN2, 7416.07139); cent(FIXO, 789.91477); });
  it("regime", () => {
    expect(resolveRegime("Presencial", "Selbetti")).toBe("Dedicado");
    expect(resolveRegime("Remoto", "Cliente sem integracao")).toBe("Semidedicado");
    expect(resolveRegime("Remoto", "Cliente integrado")).toBe("Pool");
  });
});

describe("Janela Comercial", () => {
  it.each([
    ["Pool", 48, 0.090909, 559.826909, 1349.741679, 2379.237932],
    ["Pool", 300, 0.568182, 3498.918182, 4288.832951, 7560.079238],
    ["Pool", 900, 1.704545, 10496.754545, 11286.669315, 19895.41568],
    ["Semidedicado", 300, 3, 24016.5744, 24806.48917, 43727.285686],
  ] as const)("%s %d", (regime, vol, fte, n1, total, preco) => {
    const r = caso(regime, "Comercial", vol);
    expect(Math.abs(r.fteCobrado - fte)).toBeLessThan(1e-6);
    cent(r.custoN1, n1); cent(r.custoTotal, total); cent(r.preco, preco);
  });
  it("Dedicado: N1 zero, custo no site", () => {
    const r = caso("Dedicado", "Comercial", 300, 0, 23038.12894 - FIXO);
    expect(r.custoN1).toBe(0); cent(r.custoTotal, 23038.12894); cent(r.preco, 40610.133862);
  });
});

describe("Composição 24x7", () => {
  it.each([
    ["Pool", 600, 0.833333, 3.333333, 23431.986667, 42696.81198],
    ["Pool", 720, 1, 4, 28118.384, 50957.692173],
    ["Semidedicado", 600, 2, 8, 73107.7984, 130262.142023],
  ] as const)("%s noturno %d", (regime, not, frac, fte, n1, preco) => {
    const r = caso(regime, "24x7", 500, not);
    expect(Math.abs(r.fracaoPosto - frac)).toBeLessThan(1e-6);
    expect(Math.abs(r.fte12x36 - fte)).toBeLessThan(1e-6);
    fr(r.reforco, 0); cent(r.custoN1, n1); cent(r.preco, preco);
  });
});

// SD4 — blocos remotos (Prompt SD4 §5). Não ajustar os esperados.
const FAIXAS = [{ de: 1, ate: 100, valor: 10 }, { de: 101, ate: 300, valor: 8 }, { de: 301, ate: 600, valor: 6.4 }, { de: 601, ate: 1500, valor: 5.12 }, { de: 1501, ate: null, valor: 4.096 }];
const R = (nome: string, pacote: "Base" | "Avancado", eq: number, execucao: "remoto" | "field"): RotinaCatalogo => ({ nome, pacote, chamadosEquivMes: eq, execucao, automatizada: false, ativa: true });
const CATALOGO: RotinaCatalogo[] = [
  R("inv", "Base", 1, "remoto"), R("sw", "Base", 1, "remoto"), R("dc", "Base", 1, "field"), R("acesso", "Base", 1, "field"), R("prev", "Base", 0.3, "field"), R("doc", "Base", 0.2, "remoto"),
  R("wifi", "Avancado", 4, "field"), R("cabo", "Avancado", 4, "field"), R("perif", "Avancado", 2, "field"), R("vida", "Avancado", 1, "remoto"), R("elet", "Avancado", 0.3, "field"), R("contr", "Avancado", 0.2, "remoto"),
];
const CPC_N2 = CN2 / 300;
const VISITA = custoPorVisita({ custoPosicaoPresencial8x5: CN2, diasUteis: 22, horasTurno: 8, duracaoHoras: 8, translado: 150 });

function casoSd4(o: { escal?: number; rotinas?: boolean; endpoints?: number; visitas?: number }) {
  const n1 = dimensionarN1({ ...BASE, regime: "Pool", janela: "Comercial", volDiurno: 300, volNoturno: 0, custoPosicao8x5: C8, custoPosicao12x36: C12 });
  const rot = demandaRotinas(CATALOGO, { rotinasAtivo: !!o.rotinas, sitePresencialAtivo: false, fieldExigeSite: false });
  const pool = custoPoolN2({ volumeTotal: 300, percEscalonamento: o.escal ?? 0, rotinasBaseChamadosEquiv: rot.base, custoPorChamadoN2: CPC_N2 });
  const avancado = rot.avancado * CPC_N2;
  const endpoint = custoEndpoint(o.endpoints ?? 0, FAIXAS, 0);
  const visitas = (o.visitas ?? 0) * VISITA;
  const p = comporPreco({ custoN1: n1.custoN1, custoN2Rateio: pool.custo, rotinasAvancado: avancado, custoSites: 0, custoEndpoint: endpoint, custoVisitas: visitas, custoFixoContrato: FIXO, percs: PERCS, pisoComercial: 0 });
  return { pool: pool.custo, demanda: pool.demandaChamados, avancado, endpoint, visitas, ...p };
}

describe("SD4 — blocos remotos", () => {
  it.each([
    [9, {}, 0, 0, 0, 0, 4288.832951, 7560.079238],
    [10, { escal: 0.3 }, 2224.821429, 0, 0, 0, 6513.65438, 11481.850926],
    [11, { rotinas: true }, 111.241071, 284.282738, 0, 0, 4684.35676, 8257.283907],
    [12, { endpoints: 1200 }, 0, 0, 7592, 0, 11880.832951, 20942.769436],
    [13, { visitas: 8 }, 0, 0, 0, 3896.753247, 8185.586198, 14429.026834],
    [14, { escal: 0.3, rotinas: true, endpoints: 1200, visitas: 8 }, 2336.0625, 284.282738, 7592, 3896.753247, 18397.931386, 32430.691673],
  ] as const)("caso %d", (_n, o, pool, av, ep, vis, total, preco) => {
    const r = casoSd4(o);
    cent(r.pool, pool); cent(r.avancado, av); cent(r.endpoint, ep); cent(r.visitas, vis); cent(r.custoTotal, total); cent(r.preco, preco);
  });
  it("caso 14: demanda única do pool N2 = 94,5", () => fr(casoSd4({ escal: 0.3, rotinas: true }).demanda, 94.5));
  it("demandaRotinas", () => {
    const d = (rotinasAtivo: boolean, fieldExigeSite: boolean) => demandaRotinas(CATALOGO, { rotinasAtivo, sitePresencialAtivo: false, fieldExigeSite });
    fr(d(true, false).base, 4.5); fr(d(true, false).avancado, 11.5);
    expect(d(false, false)).toEqual({ base: 0, avancado: 0 });
    fr(d(true, true).base, 2.2); fr(d(true, true).avancado, 1.2);
  });
  it.each([[50, 0, 500], [100, 0, 1000], [300, 0, 2600], [1200, 0, 7592], [0, 500, 0], [10, 500, 500]])("custoEndpoint %d ativos, piso %d", (a, piso, esp) => cent(custoEndpoint(a, FAIXAS, piso), esp));
  it("custoPorVisita", () => cent(VISITA, 487.094154));
});
