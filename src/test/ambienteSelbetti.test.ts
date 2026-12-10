import { describe, it, expect } from "vitest";
import { ITSM_DEFAULTS, computeITSMResults, type ITSMState } from "@/hooks/useITSMCalculator";
import { alternarAmbienteSelbetti, limitarCriticidade } from "@/lib/ambienteSelbetti";
import { CLIENT_PROFILE_CALCULATOR_FIELDS } from "@/lib/clientProfileFields";

const cenario: ITSMState = {
  ...ITSM_DEFAULTS, tierMonitor: true, tierFlow: true, tierOperation: true,
  qtdServidores: 80, qtdAtivosRede: 40, qtdBancosDados: 10, qtdSistemas: 4, criticidadeNivel: 3,
};

describe("ambiente fornecido pela Selbetti", () => {
  it("nasce desligado e é dado da cotação", () => {
    expect(ITSM_DEFAULTS.ambienteSelbetti).toBe(false);
    expect(CLIENT_PROFILE_CALCULATOR_FIELDS.has("ambienteSelbetti")).toBe(true);
  });
  it("ligar com criticidade 2, 3 ou 4 leva para Baixo (1)", () => {
    for (const n of [2, 3, 4]) expect(alternarAmbienteSelbetti(n, true)).toEqual({ ambienteSelbetti: true, criticidadeNivel: 1 });
  });
  it("ligar com criticidade 0 ou 1 mantém o nível", () => {
    expect(alternarAmbienteSelbetti(0, true).criticidadeNivel).toBe(0);
    expect(alternarAmbienteSelbetti(1, true).criticidadeNivel).toBe(1);
  });
  it("desligar mantém o nível atual e libera o slider", () => {
    expect(alternarAmbienteSelbetti(1, false)).toEqual({ ambienteSelbetti: false, criticidadeNivel: 1 });
    expect(limitarCriticidade(4, false)).toBe(4);
  });
  it("com a marca ligada o slider não aceita os níveis 2, 3 e 4", () => {
    expect([0, 1, 2, 3, 4].map((n) => limitarCriticidade(n, true))).toEqual([0, 1, 1, 1, 1]);
  });
  it("a marca sozinha não muda nenhum resultado", () => {
    expect(computeITSMResults({ ...cenario, ambienteSelbetti: true })).toEqual(computeITSMResults(cenario));
    const antiga = { ...cenario } as Partial<ITSMState>;
    delete antiga.ambienteSelbetti;
    expect(computeITSMResults(antiga as ITSMState)).toEqual(computeITSMResults(cenario));
  });
  it("ligar a marca dá o mesmo resultado que pôr o slider em Baixo à mão", () => {
    const ligado = computeITSMResults({ ...cenario, ...alternarAmbienteSelbetti(cenario.criticidadeNivel, true) });
    const manual = computeITSMResults({ ...cenario, criticidadeNivel: 1 });
    expect(ligado).toEqual(manual);
    expect(ligado).not.toEqual(computeITSMResults(cenario));
  });
});
