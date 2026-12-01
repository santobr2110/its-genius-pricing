import { describe, expect, it } from "vitest";
import { calcularSd } from "@/lib/serviceDesk/calculo";
import { congelarSd, diferencasParametrosSd, mesmaCotacaoSd } from "@/lib/serviceDesk/snapshot";

// SD8 §5 — congelamento. Valores esperados do prompt; não ajustar.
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
const perfis = [
  { papel: "N1", salario_base: 2500, padrao: true, ativo: true },
  { papel: "N2", salario_base: 3221.73, padrao: true, ativo: true },
  { papel: "Campo", salario_base: 3221.73, padrao: true, ativo: true },
];
const gates = { modalidade: "Remoto", itsm: "Selbetti", janela: "Comercial", volumeDiurno: 300, volumeNoturno: 0, percEscalonamentoN2: 0,
  rotinasAtivo: false, presencialAtivo: false, volumeEndpoints: 0, tipoOperacao: "Servicos", visitasMes: 0, exclusividade: "Compartilhado" };
const config = { municipio: "Joinville", rentabilidadePerc: 20, encFinancPerc: 0, descontoTotalPerc: 0 };
const sites = [{ nome: "Matriz", volumeDiurno: 10, volumeNoturno: 0 }];

function base() {
  const c = calcularSd({ gates, sites, params, perfis, rotinas: [], percs: null });
  return { c, s: congelarSd({ gates, sites, config, params, perfis, rotinas: [], percs: c.percs, resultado: { custoTotal: c.custoTotal, precoVenda: c.precoVenda, margem: 20, blocos: c.blocos }, usuario: "bruno" }) };
}

describe("SD8 — snapshot", () => {
  it("congelarSd não compartilha referência", () => {
    const g = { ...gates }; const p = { ...params };
    const s = congelarSd({ gates: g, sites, config, params: p, perfis, rotinas: [], percs: base().c.percs, resultado: { custoTotal: 0, precoVenda: 0, margem: 0, blocos: [] }, usuario: "x" });
    g.volumeDiurno = 999; p["operacao.ahtMinutos"] = 18;
    expect(s.gates.volumeDiurno).toBe(300);
    expect(s.params["operacao.ahtMinutos"]).toBe(15);
  });
  it("versaoAnterior 2 gera versão 3", () => {
    const { c } = base();
    expect(congelarSd({ gates, sites, config, params, perfis, rotinas: [], percs: c.percs, resultado: { custoTotal: 0, precoVenda: 0, margem: 0, blocos: [] }, usuario: "x", versaoAnterior: 2 }).versao).toBe(3);
  });
  it("mesmaCotacaoSd", () => {
    const { s } = base();
    expect(mesmaCotacaoSd(s, { ...gates }, [...sites], { ...config })).toBe(true);
    expect(mesmaCotacaoSd(s, { ...gates, janela: "24x7" }, sites, config)).toBe(false);
    expect(mesmaCotacaoSd(s, gates, [{ ...sites[0], volumeDiurno: 11 }], config)).toBe(false);
    expect(mesmaCotacaoSd(s, gates, sites, { ...config, rentabilidadePerc: 25 })).toBe(false);
  });
  it("diferencasParametrosSd ignora status/observação", () => {
    const { s } = base();
    expect(diferencasParametrosSd(s, { ...params, "operacao.ahtMinutos": 18 }, perfis)).toEqual(["operacao.ahtMinutos: 15 → 18"]);
    expect(diferencasParametrosSd(s, params, perfis.map((p) => ({ ...p, status: "a_confirmar", observacao: "x", ordem: 9 })))).toEqual([]);
    expect(diferencasParametrosSd(s, params, perfis.map((p) => (p.papel === "N1" ? { ...p, salario_base: 2700 } : p)))).toHaveLength(1);
  });
  it("recálculo congelado reproduz o número mesmo com AHT vivo em 18", () => {
    const { c, s } = base();
    expect(Math.abs(c.precoVenda - 7560.079238)).toBeLessThan(1e-5);
    const vivo = calcularSd({ gates, sites, params: { ...params, "operacao.ahtMinutos": 18 }, perfis, rotinas: [], percs: null });
    expect(vivo.precoVenda).toBeCloseTo(8793.61, 2);
    const cong = calcularSd({ gates: s.gates, sites: s.sites, params: s.params, perfis: s.perfis, rotinas: s.rotinas, percs: s.percs });
    expect(Math.abs(cong.precoVenda - 7560.079238)).toBeLessThan(1e-5);
  });
});
