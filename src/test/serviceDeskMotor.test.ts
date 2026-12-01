import { saturacaoPoolNoturno } from "@/lib/serviceDesk/saturacao";
import { describe, expect, it } from "vitest";
import { agentesMinimos, intensidadeTrafego } from "@/lib/serviceDesk/erlang";
import { demandaRotinas, type RotinaCatalogo } from "@/lib/serviceDesk/rotinas";
import { custoEndpoint } from "@/lib/serviceDesk/endpoint";
import { custoPoolN2, custoPorVisita, capacidadeMensalFTE, capacidadesPosto24x7, comporPreco, custoFixoContrato, custoPorPosicao, dimensionarN1, dimensionarSites, gatesDescartadosSd, normalizarGatesSd, resolveRegime, type JanelaSd, type RegimeCusto } from "@/lib/serviceDesk/dimensionamento";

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
    expect(resolveRegime("Presencial", "Selbetti", "Compartilhado")).toBe("Dedicado");
    expect(resolveRegime("Remoto", "Cliente sem integracao", "Compartilhado")).toBe("Semidedicado");
    expect(resolveRegime("Remoto", "Cliente integrado", "Compartilhado")).toBe("Pool");
    expect(resolveRegime("Remoto", "Cliente integrado", "Dedicado")).toBe("Dedicado");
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
  it("Dedicado: N1 integral, com piso do Erlang", () => {
    const r = caso("Dedicado", "Comercial", 300);
    expect(Math.abs(r.fteCobrado - 3)).toBeLessThan(1e-6);
    cent(r.custoN1, 18474.288); cent(r.custoTotal, 19264.20277); cent(r.preco, 33957.699224);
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

// SD5 — sites presenciais (Prompt SD5 §8). Não ajustar os esperados.
describe("SD5 — sites presenciais", () => {
  const CAMPO8 = pos(3221.73, 0), CAMPO12 = pos(3221.73, 0.4), CAP_CAMPO = 100;
  const SITES = (janela: JanelaSd, lst: [number, number][], ativo = true) =>
    dimensionarSites({ presencialAtivo: ativo, janela, sites: lst.map(([d, n], i) => ({ nome: `S${i}`, volumeDiurno: d, volumeNoturno: n })),
      capacidadeCampoMes: CAP_CAMPO, diasUteis: 22, horasTurno: 8, horasNoturnas: 8, diasCorridos: 30, custoCampo8x5: CAMPO8, custoCampo12x36: CAMPO12 });
  const S4: [number, number][] = [[80, 20], [150, 30]];
  it("constantes de campo", () => { cent(CAMPO8, 7416.07139); cent(CAMPO12, 9662.261546); });
  it.each([
    ["S1", "Comercial", [[80, 0]], true, [1], 7416.07139, 0, 0, 7416.07139],
    ["S2", "Comercial", [[80, 40]], true, [1], 7416.07139, 0, 0, 7416.07139],
    ["S3", "Estendida", [[80, 40]], true, [2], 14832.14278, 0, 0, 14832.14278],
    ["S4", "24x7", S4, true, [0, 0], 0, 1, 34156.665872, 34156.665872],
    ["S5", "24x7", [[200, 300]], true, [0], 0, 3, 102469.997616, 102469.997616],
    ["S6", "24x7", [[0, 60]], true, [0], 0, 1, 34156.665872, 34156.665872],
    ["S7", "24x7", S4, false, [], 0, 0, 0, 0],
    ["S8", "24x7", [[600, 50]], true, [4], 29664.28556, 1, 34156.665872, 63820.951432],
    ["S9", "24x7", [[500, 40], [200, 10]], true, [4, 2], 44496.42834, 1, 34156.665872, 78653.094212],
  ] as const)("%s", (_n, janela, lst, ativo, ftes, diurno, postos, noturno, total) => {
    const r = SITES(janela, lst as unknown as [number, number][], ativo);
    expect(r.sites.map((s) => s.fte)).toEqual(ftes);
    cent(r.custoDiurno, diurno); expect(r.postosNoturnos).toBe(postos); cent(r.custoNoturnoCompartilhado, noturno); cent(r.custoSites, total);
  });
  it("S8/S9 bases após o crédito", () => {
    fr(SITES("24x7", [[600, 50]]).sites[0].volumeBase, 327.272727);
    const s9 = SITES("24x7", [[500, 40], [200, 10]]).sites; fr(s9[0].volumeBase, 305.194805); fr(s9[1].volumeBase, 122.077922);
  });
  it("capacidade diurna por posto de campo", () => fr(SITES("24x7", [[0, 1]]).capacidadeDiurnaPosto, 272.727273));
  it.each([
    ["S4", S4, 0.684444], ["S5", [[200, 300]], 0.407407], ["S6", [[0, 60]], 0.146667], ["S8", [[600, 50]], 0.788889], ["S9", [[500, 40], [200, 10]], 0.788889],
  ] as const)("saturação do pool %s", (_n, lst, v) => fr(saturacaoPoolNoturno(SITES("24x7", lst as unknown as [number, number][]))!, v));
  it.each([
    [[[100, 100], [5, 0], [900, 20]]], [[[1, 300], [2000, 1]]], [[[50, 10], [60, 10], [70, 10], [3000, 400]]], [[[100, 100]]],
  ] as const)("rateio: um site zera só se todos zerarem %#", (lst) => {
    const z = SITES("24x7", lst as unknown as [number, number][]).sites.map((s) => s.volumeBase === 0);
    if (z.some(Boolean)) expect(z.every(Boolean)).toBe(true);
  });
  it("capacidade noturna por posto de campo", () => fr(SITES("24x7", [[0, 1]]).capacidadeNoturnaPosto, 136.363636));
  it("headcount 12x36 do pool é postos × 4", () => fr(SITES("24x7", [[200, 300]]).fte12x36, 12));

  const SITES_S4 = SITES("24x7", S4).custoSites;
  it.each([
    ["D1 Presencial puro", "Comercial", 0, 0, SITES_S4, 0, 34946.580642, 61601.587593],
    ["D2 Híbrido", "Comercial", 300, 0, SITES_S4, 18474.288, 53420.868642, 94166.875801],
    ["D3 Remoto dedicado", "Comercial", 300, 0, 0, 18474.288, 19264.20277, 33957.699224],
    ["D4 Híbrido 24x7", "24x7", 500, 600, SITES_S4, 56236.768, 91183.348642, 160732.149906],
  ] as const)("%s", (_n, janela, d, n, sites, n1, total, preco) => {
    const r = caso("Dedicado", janela, d, n, sites);
    cent(r.custoN1, n1); cent(r.custoTotal, total); cent(r.preco, preco);
  });
});

describe("SD7 — normalização dos gates", () => {
  const g = { modalidade: "Remoto", volumeDiurno: 300, volumeNoturno: 50, presencialAtivo: true };
  it("Remoto desliga presencial e preserva volume", () => {
    const n = normalizarGatesSd(g);
    expect(n.presencialAtivo).toBe(false); expect(n.volumeDiurno).toBe(300); expect(n.volumeNoturno).toBe(50);
  });
  it("Presencial zera volume remoto e força presencial", () => {
    const n = normalizarGatesSd({ ...g, modalidade: "Presencial", presencialAtivo: false });
    expect(n.volumeDiurno).toBe(0); expect(n.volumeNoturno).toBe(0); expect(n.presencialAtivo).toBe(true);
  });
  it("Hibrido não altera nada", () => {
    const h = { ...g, modalidade: "Hibrido" };
    expect(normalizarGatesSd(h)).toEqual(h);
  });
  it("gatesDescartadosSd relata o volume fora do preço", () => {
    const d = gatesDescartadosSd({ ...g, modalidade: "Presencial" });
    expect(d.volumeRemotoDescartado).toBe(350);
  });
});
