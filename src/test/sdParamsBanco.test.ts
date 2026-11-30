import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { resolverParamsSd } from "@/pages/serviceDesk/useSdResultado";
import { comporPreco, custoFixoContrato, custoPorPosicao, dimensionarN1 } from "@/lib/serviceDesk/dimensionamento";

// Valores semeados em sd_params/sd_perfis (SD3 §4) — o preço deve ser idêntico ao da SD2.
const params: Record<string, unknown> = {
  "operacao.diasUteis": 22, "operacao.horasTurno": 8, "operacao.horasNoturnas": 8, "operacao.diasCorridos": 30,
  "operacao.ocupacao": 0.75, "operacao.ahtMinutos": 15, "operacao.fatorPenalizacaoSemidedicado": 1.3,
  "n1.adicionalNoturno": 0.4, "n1.encargos": 0.66, "n1.beneficios": 1381.52, "n1.gestaoSupervisao": 0.05, "n1.equipamentos": 350,
  "n2.encargos": 0.66, "n2.beneficios": 1381.52, "n2.gestaoSupervisao": 0.05, "n2.equipamentos": 350,
  "sla.tmeAlvoSegundos": 40, "sla.picoVarejo": 0.4, "sla.picoIndustria": 0.35, "sla.picoServicos": 0.25,
  "contrato.horasGestao": 8, "contrato.horasRelatorio": 6, "contrato.licencaItsm": 200, "contrato.pisoComercial": 0,
  "financeiro.sigmaSemProdutoFiscal": 43.27,
  // Chaves adicionadas no SD4/SD5 (não entram nestes casos).
  "n2.capacidadeChamadosMes": 200, "campo.encargos": 0.66, "campo.beneficios": 1381.52, "campo.gestaoSupervisao": 0.05, "campo.equipamentos": 350,
  "campo.adicionalNoturno": 0.4, "campo.capacidadeChamadosMes": 80, "campo.visitaTransladoRS": 150, "campo.visitaDuracaoHoras": 8,
  "endpoint.faixas": [], "endpoint.pisoMensal": 0, "rotinas.fieldExigeSitePresencial": false,
};
const perfis = [
  { id: "a", papel: "N1", senioridade: "Junior", salario_base: 2500, padrao: true, ativo: true, ordem: 1, status: "confirmado", updated_at: "", updated_by: null },
  { id: "b", papel: "N2", senioridade: "Pleno", salario_base: 3221.73, padrao: true, ativo: true, ordem: 2, status: "confirmado", updated_at: "", updated_by: null },
  { id: "c", papel: "Campo", senioridade: "Pleno", salario_base: 2500, padrao: true, ativo: true, ordem: 3, status: "confirmado", updated_at: "", updated_by: null },
];

function preco(vol: number, ocupacao = 0.75) {
  const P = resolverParamsSd({ ...params, "operacao.ocupacao": ocupacao }, perfis);
  const pos = (s: number, ad: number, g: "posN1" | "posN2") => custoPorPosicao({ salarioBase: s, adicionalNoturno: ad, ...P[g] });
  const n1 = dimensionarN1({ ...P, regime: "Pool", janela: "Comercial", volDiurno: vol, volNoturno: 0, percPico: P.percPico.Servicos,
    custoPosicao8x5: pos(P.salarioN1, 0, "posN1"), custoPosicao12x36: pos(P.salarioN1, P.adicionalNoturno, "posN1") });
  const fixo = custoFixoContrato({ custoPosicaoN2: pos(P.salarioN2, 0, "posN2"), diasUteis: P.diasUteis, horasTurno: P.horasTurno, horasGestao: P.horasGestao, horasRelatorio: P.horasRelatorio, licencaItsm: P.licencaItsm });
  return comporPreco({ custoN1: n1.custoN1, custoN2Rateio: 0, rotinasAvancado: 0, custoSites: 0, custoEndpoint: 0, custoVisitas: 0, custoFixoContrato: fixo,
    percs: { pis: 0, cofins: 0, iss: 0, comissao: 0, irpjCsll: 0, encFinanc: 0, lucro: P.sigmaSemProdutoFiscal }, pisoComercial: P.pisoComercial }).preco;
}

describe("SD3 — parâmetros do banco preservam o preço da SD2", () => {
  it("300 chamados = R$ 7.560,08", () => expect(preco(300)).toBeCloseTo(7560.08, 2));
  it("48 chamados = R$ 2.379,24", () => expect(preco(48)).toBeCloseTo(2379.24, 2));
  it("900 chamados = R$ 19.895,42", () => expect(preco(900)).toBeCloseTo(19895.42, 2));
  it("ocupação 65% encarece", () => expect(preco(300, 0.65)).toBeGreaterThan(7560.08));
  it("parâmetro ausente gera erro", () => {
    const { ["contrato.licencaItsm"]: _x, ...semLicenca } = params;
    expect(() => resolverParamsSd(semLicenca, perfis)).toThrow(/contrato.licencaItsm/);
  });
});
