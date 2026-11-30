import { describe, it, expect } from "vitest";
import { paramsFromRows, tecnologiasDoNivel, type PhNivel, type PhTecnologia } from "@/lib/pacoteHoras/calc";
import {
  computeCarrinhoPh, congelar, CONFIG_PH_PADRAO, descontoEfetivo, entradasDoSnapshot, globaisDoSnapshot, mesmasEntradasPh, montarEntradas,
  podeEmitirPh, type GlobaisPh,
} from "@/lib/pacoteHoras/carrinho";
import { validarLinha } from "@/lib/pacoteHoras/planilha";
import { montarModeloPropostaPh } from "@/lib/pacoteHoras/proposta";

const niveis: PhNivel[] = [
  { id: "L", slug: "light", nome: "Light", custo_hora: 100, ordem: 1, a_confirmar: false },
  { id: "S", slug: "standard", nome: "Standard", custo_hora: 135, ordem: 2, a_confirmar: false },
  { id: "P", slug: "premium", nome: "Premium", custo_hora: 200, ordem: 3, a_confirmar: false },
];
const tecs: PhTecnologia[] = [
  { id: "win", familia: "Infra", nome: "Windows Server", nivel_id: "L", ativo: true, ordem: 1, a_confirmar: false },
  { id: "lin", familia: "Infra", nome: "Linux", nivel_id: "S", ativo: true, ordem: 2, a_confirmar: false },
  { id: "vmw", familia: "Infra", nome: "VMware vSphere", nivel_id: "P", ativo: true, ordem: 3, a_confirmar: false },
];
const prm = { ...paramsFromRows([]), custoHoraGp: 150 };
const tax = () => ({ pisPerc: 0.65, cofinsPerc: 3, issPerc: 3 });
const tiers = [{ minRent: -100, maxRent: null, comissao: 5 }];
const g: GlobaisPh = { comissaoFixaPerc: null, retencaoPerc: 5, irpjCsllPerc: 10.34, irpjCsllConvencao: "padrao_site", encFinancPerc: 0, descontoTotalPerc: 0, campanha: null, pisoPerc: 20 };

describe("Pacote de Horas — parâmetros", () => {
  it("padrões do documento", () => {
    const p = paramsFromRows([]);
    expect(p.pctGpPacote).toBe(0); expect(p.pctGpConsultoria).toBe(20);
    expect(p.rentabilidadePadraoPerc).toBe(20); expect(p.rentabilidadePisoPerc).toBe(20); expect(p.produtoPadrao).toBe("PH");
  });
  it("tecnologias filtradas por nível ≤ escolhido", () => {
    expect(tecnologiasDoNivel("S", niveis, tecs).map((t) => t.id)).toEqual(["win", "lin"]);
    expect(tecnologiasDoNivel("L", niveis, tecs).map((t) => t.id)).toEqual(["win"]);
  });
});

describe("Pacote de Horas — motor", () => {
  it("pacote: custo = horas × custo-hora do nível; GP 0", () => {
    const e = montarEntradas("pacote", [{ id: "1", nivelId: "P", horas: 10, tecnologiaIds: ["vmw"], descontoPerc: 0 }], [], niveis, tecs, prm, 0, 20, tax);
    const c = computeCarrinhoPh(e, g, tiers);
    expect(c.custoExecucao).toBe(2000); expect(c.custoGp).toBe(0); expect(c.custoTotal).toBe(2000);
    expect(c.rentabilidadePerc).toBeCloseTo(20, 4);
  });
  it("consultoria: custo pelo nível da tecnologia + GP 20% × custo-hora GP", () => {
    const at = [
      { id: "a", fase: "F1", atividade: "x", tecnologiaId: "win", horas: 10 },
      { id: "b", fase: "F2", atividade: "y", tecnologiaId: "vmw", horas: 10 },
    ];
    const c = computeCarrinhoPh(montarEntradas("consultoria", [], at, niveis, tecs, prm, 20, 20, tax), g, tiers);
    expect(c.custoExecucao).toBe(3000); // 10×100 + 10×200
    expect(c.horasGp).toBe(4); expect(c.custoGp).toBe(600); expect(c.custoTotal).toBe(3600);
    expect(c.custoHoraMedio).toBe(150);
  });
  it("descontos combinam campanha × linha × total e derrubam a rentabilidade abaixo do piso", () => {
    expect(descontoEfetivo(10, 10, 0)).toBeCloseTo(19, 6);
    const e = montarEntradas("pacote", [{ id: "1", nivelId: "S", horas: 10, tecnologiaIds: [], descontoPerc: 10 }], [], niveis, tecs, prm, 0, 20, tax);
    const c = computeCarrinhoPh(e, g, tiers);
    expect(c.rentabilidadePerc).toBeLessThan(20);
    expect(c.abaixoPiso).toBe(true);
    expect(podeEmitirPh(c, null)).toBe(false);
    expect(podeEmitirPh(c, "approved")).toBe(true);
  });
  it("na rentabilidade padrão (= piso) não exige aprovação", () => {
    const e = montarEntradas("pacote", [{ id: "1", nivelId: "S", horas: 10, tecnologiaIds: [], descontoPerc: 0 }], [], niveis, tecs, prm, 0, 20, tax);
    const c = computeCarrinhoPh(e, g, tiers);
    expect(c.abaixoPiso).toBe(false); expect(podeEmitirPh(c, null)).toBe(true);
  });
  it("snapshot reproduz o resultado e detecta alteração", () => {
    const linhas = [{ id: "1", nivelId: "S", horas: 10, tecnologiaIds: [], descontoPerc: 0 }];
    const e = montarEntradas("pacote", linhas, [], niveis, tecs, prm, 0, 20, tax);
    const s = congelar("pacote", linhas, [], e, g, "Joinville", "u", tiers);
    const a = computeCarrinhoPh(e, g, tiers), b = computeCarrinhoPh(entradasDoSnapshot(s), globaisDoSnapshot(s), s.comissaoTiers);
    expect(b.precoFinalTotal).toBeCloseTo(a.precoFinalTotal, 8);
    expect(mesmasEntradasPh(s, "pacote", linhas, [], CONFIG_PH_PADRAO, 20, 0)).toBe(true);
    expect(mesmasEntradasPh(s, "pacote", [{ ...linhas[0], horas: 11 }], [], CONFIG_PH_PADRAO, 20, 0)).toBe(false);
  });
});

describe("Pacote de Horas — planilha e proposta", () => {
  it("valida tecnologia, horas e fase", () => {
    const r = validarLinha({ linha: 2, fase: "", atividade: "a", tecnologia: "Nada", horas: 0, observacao: "" }, tecs);
    expect(r.erros).toEqual(["Fase vazia", "Tecnologia inexistente", "Horas deve ser inteiro > 0"]);
    expect(validarLinha({ linha: 3, fase: "F", atividade: "a", tecnologia: "linux", horas: 4, observacao: "" }, tecs).tecnologiaId).toBe("lin");
  });
  it("proposta de consultoria não mostra GP nem custo", () => {
    const at = [{ id: "a", fase: "F1", atividade: "x", tecnologiaId: "win", horas: 10 }];
    const c = computeCarrinhoPh(montarEntradas("consultoria", [], at, niveis, tecs, prm, 20, 20, tax), g, tiers);
    const m = montarModeloPropostaPh({ carrinho: c, modalidade: "consultoria", params: prm, textos: {}, codigo: "X", cliente: "C" });
    expect(m.horasTotal).toBe(10);
    expect(JSON.stringify(m)).not.toMatch(/custo|gp/i);
  });
});

describe("tecnologias incluídas no pacote", () => {
  it("seleção restrita ao nível; vazia = todas do nível", async () => {
    const { montarEntradas } = await import("@/lib/pacoteHoras/carrinho");
    const niveis = [{ id: "L", ordem: 1, nome: "Light", custo_hora: 100 }, { id: "S", ordem: 2, nome: "Standard", custo_hora: 120 }] as any;
    const tecs = [{ id: "a", nome: "Windows", familia: "SO", nivel_id: "L", ativo: true, ordem: 1 },
      { id: "b", nome: "VMware", familia: "Virt", nivel_id: "S", ativo: true, ordem: 1 },
      { id: "c", nome: "Inativa", familia: "X", nivel_id: "S", ativo: false, ordem: 2 }] as any;
    const e = montarEntradas("pacote", [{ id: "1", nivelId: "S", horas: 10, tecnologiaIds: ["a"], descontoPerc: 0 }], [], niveis, tecs, { custoHoraGp: 0 } as any, 0, 20, () => null);
    expect(e[0].tecnologias).toEqual(["VMware"]);
    const tecs2 = [...tecs, { id: "d", nome: "Oracle", familia: "BD", nivel_id: "S", ativo: true, ordem: 3 }];
    const e2 = montarEntradas("pacote", [{ id: "1", nivelId: "S", horas: 10, tecnologiaIds: ["d"], descontoPerc: 0 }], [], niveis, tecs2, { custoHoraGp: 0 } as any, 0, 20, () => null);
    expect(e2[0].tecnologias).toEqual(["Oracle"]);
    const e3 = montarEntradas("pacote", [{ id: "1", nivelId: "S", horas: 10, tecnologiaIds: [], descontoPerc: 0 }], [], niveis, tecs2, { custoHoraGp: 0 } as any, 0, 20, () => null);
    expect(e3[0].tecnologias).toEqual(["VMware", "Oracle"]);
  });
});
