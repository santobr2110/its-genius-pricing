import { describe, expect, it } from "vitest";
import { calcularBackup, margemEfetiva, normalizarEntrada, paramsFromRows, parcelasProvisorias, type BkpParams, type BkpRotina } from "@/lib/backup/calc";
import { DEFAULT_NIVEIS, DEFAULT_OBS_FAIXAS, DEFAULT_PORTES } from "@/lib/custoObservabilidadeNiveis";
import { resolveIrpjCsllPerc, type CascataPercs } from "@/lib/pricing/cascata";

// Valores iniciais do documento "Smart Flow · Gestão de Backup — C1" (seção 2) e critérios de aceite (seção 8).
const P: BkpParams = {
  pesoUmProtegido: 0.2, nvpsProtegido: 0.2, pesoUmServidorBackup: 1.0, nvpsServidorBackup: 2.5,
  taxaChamadosProtegido: 0.35, minutosPorChamadoN1: 15, custoHoraN1: 33.6, custoHoraN3: 120, custoProxy: 35,
  horasN3Min: 0, horasN3Max: 20, fatorRotinaAutomatizadaPerc: 20, pisoMensalVenda: 1000,
  rentabilidadePadraoPerc: 20, irpjCsllConvencao: "roi_ito", comissaoPerc: 6.1, encFinancPerc: 0,
  produtoPadrao: "", municipioPadrao: "Joinville",
  fatorPlataformaM1: DEFAULT_NIVEIS.M1.fatorPlataforma, pisoManutencaoM1: DEFAULT_NIVEIS.M1.pisoManutencao,
  faixasUmM1: DEFAULT_OBS_FAIXAS, portes: DEFAULT_PORTES,
};
const rot = (id: string, execucoes_mes: number, horas_execucao: number, automatizada = false): BkpRotina =>
  ({ id, nome: id, frequencia: "", execucoes_mes, horas_execucao, abrangencia: "ambiente", automatizada, ativo: true, ordem: 0, status: "a_confirmar" });
const ROTINAS: BkpRotina[] = [rot("bkp-hc", 4.33, 0.25, true), rot("bkp-val", 0.5, 1), rot("bkp-rst", 0.333, 2), rot("bkp-ret", 0.333, 1), rot("bkp-seg", 0.167, 2), rot("bkp-rel", 1, 1)];
// Código fiscal resolvendo 5,65% de PIS+COFINS+ISS; IR/CSLL pela convenção roi_ito com ROI 20%.
const PERCS: CascataPercs = { pis: 0.65, cofins: 3, iss: 2, comissao: 6.1, irpjCsll: resolveIrpjCsllPerc("roi_ito", { roiPerc: 20 }), encFinanc: 0, lucro: 20 };
const ref = (protegidos: number, rotinas = ROTINAS) => calcularBackup({ protegidos, servidoresBackup: 1, qtdProxies: 1, horasN3: 0 }, P, rotinas, PERCS);

describe("Smart Flow · Gestão de Backup — motor (C1)", () => {
  it("1. P=50: UM 11, NVPS 12,5, porte Nano (fator 0,8)", () => {
    const r = ref(50);
    expect(r.um).toBeCloseTo(11, 9); expect(r.nvps).toBeCloseTo(12.5, 9);
    expect(r.porte.nome).toBe("Nano"); expect(r.porte.fatorCarga).toBe(0.8);
  });
  it("2. custo de monitoramento = R$ 68,55", () => expect(ref(50).custoMonit).toBeCloseTo(68.55, 2));
  it("3. proxy R$ 35 e N1 R$ 147,00", () => {
    const r = ref(50);
    expect(r.custoProxy).toBe(35); expect(r.chamadosN1).toBeCloseTo(17.5, 9); expect(r.custoN1).toBeCloseTo(147, 6);
  });
  it("4. horas de rotinas 3,05 h e custo de rotinas R$ 365,94", () => {
    const r = ref(50);
    expect(r.horasRotinas).toBeCloseTo(3.05, 2); expect(r.custoRotinas).toBeCloseTo(365.94, 2);
  });
  it("5. custo total R$ 616,49; preço ≈ R$ 1.130 (markup ≈ 1,836), sem piso; ≈ R$ 22,60 por servidor", () => {
    const r = ref(50);
    expect(r.custoTotal).toBeCloseTo(616.49, 2);
    expect(r.markup).toBeCloseTo(1.836, 2);
    expect(r.pvCalculado).toBeGreaterThan(1125); expect(r.pvCalculado).toBeLessThan(1135);
    expect(r.pisoAplicado).toBe(false); expect(r.pv).toBe(r.pvCalculado);
    expect(r.precoPorProtegido).toBeCloseTo(22.6, 0);
    expect(r.margemEfetivaPerc).toBeCloseTo(20, 6);
  });
  it("6. P=20: preço calculado ≈ R$ 900, piso aplicado, R$ 1.000 e R$ 50,00 por servidor, com margem efetiva", () => {
    const r = ref(20);
    expect(r.pvCalculado).toBeGreaterThan(890); expect(r.pvCalculado).toBeLessThan(910);
    expect(r.pisoAplicado).toBe(true); expect(r.pv).toBe(1000); expect(r.precoPorProtegido).toBe(50);
    expect(r.margemEfetivaPerc).toBeGreaterThan(20);
    expect(r.margemEfetivaPerc).toBeCloseTo(margemEfetiva(r.custoTotal, 1000, PERCS), 9);
    // A cascata fecha no preço cobrado: custo + todos os valores = pv.
    const soma = r.custoTotal + Object.values(r.valores).reduce((a, b) => a + b, 0);
    expect(soma).toBeCloseTo(1000, 6);
  });
  it("6b. P=500: UM 101, NVPS 102,5, porte Small; custo ≈ R$ 2.588 e ≈ R$ 9,50 por servidor, abaixo do cenário de 50", () => {
    const r = ref(500);
    expect(r.um).toBeCloseTo(101, 9); expect(r.nvps).toBeCloseTo(102.5, 9);
    expect(r.porte.nome).toBe("Small"); expect(r.porte.fatorCarga).toBe(1);
    expect(r.custoTotal).toBeCloseTo(2588, 0);
    expect(r.precoPorProtegido).toBeCloseTo(9.5, 1);
    expect(r.precoPorProtegido).toBeLessThan(ref(50).precoPorProtegido);
  });
  it("7. bkp-hc não automatizada aumenta o custo de rotinas em ≈ R$ 104", () => {
    const manual = ROTINAS.map((x) => (x.id === "bkp-hc" ? { ...x, automatizada: false } : x));
    expect(ref(50, manual).custoRotinas - ref(50).custoRotinas).toBeCloseTo(4.33 * 0.25 * 0.8 * 120, 6);
  });
  it("rotina individual multiplica pelos servidores protegidos; inativa não entra", () => {
    const base = ref(50).custoRotinas;
    expect(ref(50, [...ROTINAS, { ...rot("x", 1, 1), abrangencia: "individual" }]).custoRotinas - base).toBeCloseTo(50 * 120, 6);
    expect(ref(50, [...ROTINAS, { ...rot("y", 1, 1), ativo: false }]).custoRotinas).toBeCloseTo(base, 9);
  });
  it("horas N3 avulsas ficam na faixa dos parâmetros e somam ao custo", () => {
    expect(normalizarEntrada({ protegidos: 0, qtdProxies: 0, servidoresBackup: -1, horasN3: 99 }, P)).toMatchObject({ protegidos: 1, qtdProxies: 1, servidoresBackup: 0, horasN3: 20 });
    const r = calcularBackup({ protegidos: 50, servidoresBackup: 1, qtdProxies: 1, horasN3: 4 }, P, ROTINAS, PERCS);
    expect(r.custoN3).toBe(480); expect(r.custoTotal - ref(50).custoTotal).toBeCloseTo(480, 6);
  });
  it("parâmetro ausente gera erro; produto fiscal vazio é permitido", () => {
    expect(() => paramsFromRows([])).toThrow(/peso_um_protegido/);
  });
  it("marca como provisória só a parcela que usa parâmetro a confirmar", () => {
    const m = parcelasProvisorias([{ key: "custo_hora_n1", status: "a_confirmar" }, { key: "custo_proxy", status: "confirmado" }], []);
    expect(m.n1).toBe(true); expect(m.proxy).toBe(false); expect(m.rotinas).toBe(false);
    expect(parcelasProvisorias([], [{ ativo: true, status: "a_confirmar" }]).rotinas).toBe(true);
  });
});
