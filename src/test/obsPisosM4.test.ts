import { describe, it, expect } from "vitest";
import {
  PISO_NIVEL_POR_CAMADA, NIVEIS_BASE, nivelAbaixoDoPiso, normalizarBaseM4Legado, rotuloNivelObs,
  obsM4Ativo, pisoCamadaDominante, computeCustoObservabilidadeNiveis,
} from "@/lib/custoObservabilidadeNiveis";
import { ITSM_DEFAULTS, type ITSMState } from "@/hooks/useITSMCalculator";
import { CLIENT_PROFILE_CALCULATOR_FIELDS } from "@/lib/clientProfileFields";

describe("pisos de observabilidade", () => {
  it("Performance e Enterprise têm piso M3; os demais ficam como estavam", () => {
    expect(PISO_NIVEL_POR_CAMADA).toEqual({ Monitor: "M1", Flow: "M1", Operation: "M2", Performance: "M3", Enterprise: "M3" });
  });
  it("Performance/Enterprise com base M2 ficam abaixo do piso; com M3 não", () => {
    expect(nivelAbaixoDoPiso("M2", PISO_NIVEL_POR_CAMADA.Performance)).toBe(true);
    expect(nivelAbaixoDoPiso("M3", PISO_NIVEL_POR_CAMADA.Performance)).toBe(false);
    expect(nivelAbaixoDoPiso("M2", PISO_NIVEL_POR_CAMADA.Enterprise)).toBe(true);
  });
  it("Operation com base M2 não gera aviso", () => {
    expect(nivelAbaixoDoPiso("M2", PISO_NIVEL_POR_CAMADA.Operation)).toBe(false);
  });
});

describe("M4 como adicional transversal", () => {
  it("a base só oferece M1, M2 e M3", () => {
    expect([...NIVEIS_BASE]).toEqual(["M1", "M2", "M3"]);
  });
  it("obsM4Apm nasce desligado e é escolha da cotação", () => {
    expect(ITSM_DEFAULTS.obsM4Apm).toBe(false);
    expect(CLIENT_PROFILE_CALCULATOR_FIELDS.has("obsM4Apm" as keyof ITSMState)).toBe(true);
  });
  it("ligar o adicional não muda o custo de monitoramento da base", () => {
    const inv = { qtdServidores: 40, qtdBancosDados: 5, qtdSistemas: 2, qtdAtivosRede: 30 };
    // O motor nem recebe o adicional: o custo depende só da base.
    const custo = (s: Pick<ITSMState, "nivelObservabilidade" | "obsM4Apm">) =>
      computeCustoObservabilidadeNiveis({ inv, nivel: s.nivelObservabilidade }).custoTotal;
    const desligado = custo({ nivelObservabilidade: "M1", obsM4Apm: false });
    expect(desligado).toBeGreaterThan(0);
    expect(custo({ nivelObservabilidade: "M1", obsM4Apm: true })).toBe(desligado);
  });
  it("rótulo do relatório e do resumo", () => {
    const s = { modeloObservabilidade: "niveis" as const, nivelObservabilidade: "M2" as const };
    expect(rotuloNivelObs({ ...s, obsM4Apm: false })).toBe("M2");
    expect(rotuloNivelObs({ ...s, obsM4Apm: true })).toBe("M2 + M4 (APM, precificado à parte)");
    expect(obsM4Ativo({ ...s, modeloObservabilidade: "classico", obsM4Apm: true })).toBe(false);
  });
});

describe("rascunho legado com M4 como base", () => {
  const rascunho = { tierMonitor: true, tierOperation: true, nivelObservabilidade: "M4" as const, qtdServidores: 10 };
  it("fora do modo cotação: base vira o piso da camada dominante e M4 vira adicional", () => {
    const n = normalizarBaseM4Legado(rascunho, false);
    expect(n).toEqual({ ...rascunho, nivelObservabilidade: "M2", obsM4Apm: true });
  });
  it("é idempotente", () => {
    const n = normalizarBaseM4Legado(rascunho, false);
    expect(normalizarBaseM4Legado(n, false)).toBe(n);
  });
  it("cotação salva não é alterada", () => {
    expect(normalizarBaseM4Legado(rascunho, true)).toBe(rascunho);
  });
  it("piso da camada dominante: Enterprise M3, Flow M1, nenhuma camada M1", () => {
    expect(pisoCamadaDominante({ tierOperation: true, tierEnterprise: true })).toBe("M3");
    expect(pisoCamadaDominante({ tierMonitor: true, tierFlow: true })).toBe("M1");
    expect(pisoCamadaDominante({})).toBe("M1");
  });
});
