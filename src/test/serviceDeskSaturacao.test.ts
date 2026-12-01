import { describe, expect, it } from "vitest";
import { calcularSd, type EntradaCalculoSd } from "@/lib/serviceDesk/calculo";
import { saturacaoN1, saturacaoSite, saturacaoPoolNoturno, composicaoTimeSd, montarPainelOperacionalSd, faixaSaturacaoSd } from "@/lib/serviceDesk/saturacao";

const params: Record<string, unknown> = {
  "operacao.diasUteis": 22, "operacao.horasTurno": 8, "operacao.horasNoturnas": 8, "operacao.diasCorridos": 30,
  "operacao.ocupacao": 0.75, "operacao.ahtMinutos": 15, "operacao.fatorPenalizacaoSemidedicado": 1.3,
  "n1.adicionalNoturno": 0.4, "n1.encargos": 0.66, "n1.beneficios": 1381.52, "n1.gestaoSupervisao": 0.05, "n1.equipamentos": 350,
  "n2.encargos": 0.66, "n2.beneficios": 1381.52, "n2.gestaoSupervisao": 0.05, "n2.equipamentos": 350, "n2.capacidadeChamadosMes": 300,
  "campo.encargos": 0.66, "campo.beneficios": 1381.52, "campo.gestaoSupervisao": 0.05, "campo.equipamentos": 350,
  "campo.adicionalNoturno": 0.4, "campo.capacidadeChamadosMes": 100, "campo.visitaTransladoRS": 150, "campo.visitaDuracaoHoras": 8,
  "sla.tmeAlvoSegundos": 40, "sla.picoVarejo": 0.4, "sla.picoIndustria": 0.35, "sla.picoServicos": 0.25,
  "contrato.horasGestao": 8, "contrato.horasRelatorio": 6, "contrato.licencaItsm": 200, "contrato.pisoComercial": 0,
  "financeiro.sigmaSemProdutoFiscal": 43.27, "endpoint.faixas": [], "endpoint.pisoMensal": 0, "rotinas.fieldExigeSitePresencial": false,
};
const perfis = [{ papel: "N1", salario_base: 2500 }, { papel: "N2", salario_base: 3221.73 }, { papel: "Campo", salario_base: 3221.73 }];
const base: EntradaCalculoSd = { params, perfis, rotinas: [], percs: null, sites: [], gates: {
  modalidade: "Remoto", itsm: "Selbetti", janela: "Comercial", volumeDiurno: 300, volumeNoturno: 0, percEscalonamentoN2: 0,
  rotinasAtivo: false, presencialAtivo: false, volumeEndpoints: 0, tipoOperacao: "Servicos", visitasMes: 0, exclusividade: "Compartilhado",
} };
const a: EntradaCalculoSd = { ...base, gates: { ...base.gates, modalidade: "Hibrido", janela: "24x7", volumeDiurno: 500, volumeNoturno: 600, presencialAtivo: true }, sites: [{ nome: "Matriz", volumeDiurno: 80, volumeNoturno: 20 }, { nome: "CD Betim", volumeDiurno: 150, volumeNoturno: 30 }] };

describe("SD10 — saturação e composição informativas", () => {
  it("A: posto N1, demanda 600/720 e folga paga", () => {
    const p = montarPainelOperacionalSd(calcularSd(a), a.gates, params);
    expect(p.saturacao.unidade).toBe("posto");
    expect(p.saturacao.necessidade).toBeCloseTo(0.833333, 6);
    expect(p.saturacao.alocado).toBe(2);
    expect(p.saturacao.folga).toBeCloseTo(1.166667, 6);
    expect(p.saturacao.saturacao).toBeCloseTo(0.416667, 6);
    expect(p.chamadosMes).toBe(1380);
  });
  it("A: campo, pool compartilhado e headcount físico", () => {
    const c = calcularSd(a);
    expect(c.n1.reforco).toBe(0);
    expect(saturacaoSite(c.sites.sites[0], 100)).toBeNull();
    expect(saturacaoSite(c.sites.sites[1], 100)).toBeNull();
    expect(saturacaoPoolNoturno(c.sites)).toBeCloseTo(0.684444, 6);
    expect(composicaoTimeSd({ ...c, janela: "24x7" })).toEqual({ fteN1: 8, fteSites: 0, pessoasCampo: 4, headcountFisico: 12 });
  });
  it("A: custo e preço D4 com crédito diurno (SD12)", () => {
    const c = calcularSd(a);
    expect(c.n1.custoN1).toBeCloseTo(56236.768, 6);
    expect(c.sites.custoSites).toBeCloseTo(34156.665872, 6);
    expect(c.custoTotal).toBeCloseTo(91183.348642, 5);
    expect(c.precoVenda).toBeCloseTo(160732.149906, 5);
  });
  it("B: 300 chamados, piso de 3 FTE e saturação 18,9%", () => {
    const b = { ...base, gates: { ...base.gates, itsm: "Cliente sem integracao" } };
    const c = calcularSd(b), s = montarPainelOperacionalSd(c, b.gates, params).saturacao;
    expect(s.unidade).toBe("fte"); expect(s.necessidade).toBeCloseTo(0.568182, 6);
    expect(s.alocado).toBe(3); expect(s.folga).toBeCloseTo(2.431818, 6);
    expect(s.saturacao).toBeCloseTo(0.189394, 6); expect(c.pisoErlangAplicado).toBe(true);
    expect(c.n1.custoN1).toBeCloseTo(24016.5744, 6); expect(c.precoVenda).toBeCloseTo(43727.285686, 5);
  });
  it("C: Pool tem saturação exatamente 100%, sem piso nem folga", () => {
    const c = calcularSd(base), p = montarPainelOperacionalSd(c, base.gates, params);
    expect(p.saturacao.saturacao).toBe(1); expect(p.saturacao.folga).toBe(0); expect(c.pisoErlangAplicado).toBe(false);
  });
  it("zero de volume/alocação não divide por zero", () => {
    const e = { ...base, gates: { ...base.gates, volumeDiurno: 0 } };
    expect(montarPainelOperacionalSd(calcularSd(e), e.gates, params).saturacao.saturacao).toBeNull();
  });
  it("presencial inativo não aloca campo nem pool noturno", () => {
    const e = { ...a, gates: { ...a.gates, presencialAtivo: false } }, c = calcularSd(e);
    expect(saturacaoPoolNoturno(c.sites)).toBeNull();
    expect(composicaoTimeSd({ ...c, janela: "24x7" }).pessoasCampo).toBe(0);
  });
  it("Comercial não tem pool noturno", () => {
    const c = calcularSd({ ...a, gates: { ...a.gates, janela: "Comercial" } });
    expect(saturacaoPoolNoturno(c.sites)).toBeNull();
  });
  it("folga nunca negativa mesmo com demanda acima da alocação", () => {
    const n1 = { ...calcularSd(base).n1, fteVolume: 4, fteCobrado: 3 };
    expect(saturacaoN1({ janela: "Comercial", n1, volDiurno: 0, volNoturno: 0, diasUteis: 22, horasTurno: 8, horasNoturnas: 8, diasCorridos: 30 }).folga).toBe(0);
  });
  it("faixas de leitura mudam em 40% e 70%", () => {
    expect(faixaSaturacaoSd(0.399)).toContain("Folga grande");
    expect(faixaSaturacaoSd(0.4)).toContain("Folga esperada");
    expect(faixaSaturacaoSd(0.7)).toContain("saudável");
  });
  it("composição usa volumes efetivos, sem sites descartados de Remoto", () => {
    const e = { ...a, gates: { ...a.gates, modalidade: "Remoto" } };
    const p = montarPainelOperacionalSd(calcularSd(e), e.gates, params);
    expect(p.chamadosMes).toBe(1100); expect(p.time.pessoasCampo).toBe(0);
  });
});
describe("SD6 — alerta de madrugada descoberta", () => {
  it("Comercial soma o noturno remoto e o dos sites", () => {
    expect(calcularSd({ ...a, gates: { ...a.gates, janela: "Comercial" } }).madrugadaDescoberta).toBe(650);
  });
  it("24x7 e Estendida não alertam", () => {
    expect(calcularSd(a).madrugadaDescoberta).toBe(0);
    expect(calcularSd({ ...a, gates: { ...a.gates, janela: "Estendida" } }).madrugadaDescoberta).toBe(0);
  });
  it("Comercial sem volume noturno não alerta", () => {
    expect(calcularSd({ ...base, gates: { ...base.gates, janela: "Comercial", volumeNoturno: 0 } }).madrugadaDescoberta).toBe(0);
  });
});
