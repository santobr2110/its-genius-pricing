import { describe, it, expect } from "vitest";
import { ITSM_DEFAULTS, computeITSMResults, type ITSMState } from "@/hooks/useITSMCalculator";
import { ROTINAS_DEFAULT, rotinaMultiplicador, COMPLEX_FLAG_KEYS, type ComplexFlags, type InventarioCounts, type Rotina } from "@/data/rotinas";
import { GMUDS_DEFAULT, bucketGmuds } from "@/data/gmuds";
import { escopoEssencialAtivo, escopoCompativel, invEscopo, limitesHorasN3Operation, rotuloOperation } from "@/lib/ambienteSelbetti";
import { computeExtrasOperacionais } from "@/lib/extrasOperacionais";
import { CLIENT_PROFILE_CALCULATOR_FIELDS } from "@/lib/clientProfileFields";

const flags = COMPLEX_FLAG_KEYS.reduce((a, k) => ({ ...a, [k]: false }), {} as ComplexFlags);
const cenario: ITSMState = {
  ...ITSM_DEFAULTS, tierMonitor: true, tierFlow: true, tierOperation: true,
  qtdServidores: 20, qtdAtivosRede: 10, qtdBancosDados: 4, qtdSistemas: 2, qtdAmbientesCloud: 1,
};
const inv = (s: ITSMState): InventarioCounts => ({
  qtdServidores: s.qtdServidores, qtdAtivosRede: s.qtdAtivosRede, qtdBancosDados: s.qtdBancosDados,
  qtdSistemas: s.qtdSistemas, qtdAmbientesCloud: s.qtdAmbientesCloud ?? 0, ...invEscopo(s),
});
/** Rotinas do Operation (comuns e gerenciais) que entram na cotação. */
const entram = (s: ITSMState) =>
  ROTINAS_DEFAULT.filter((r) => r.oferta === "Operation" && rotinaMultiplicador(r, inv(s), flags) > 0).map((r) => r.id).sort();
const extras = (s: ITSMState) => computeExtrasOperacionais(s, computeITSMResults(s), ROTINAS_DEFAULT, GMUDS_DEFAULT);

const NOVAS = ["bkp-4", "fin-1", "fin-2", "so-1"];
const ESSENCIAIS = ["bkp-2", "bkp-3", "bkp-4", "cl-2", "fin-1", "fin-2", "ito-1", "lnx-1", "so-1", "win-2"];

describe("escopoEssencialAtivo", () => {
  it("só vale com ambiente Selbetti + Operation + escopo essencial", () => {
    expect(escopoEssencialAtivo({ ambienteSelbetti: true, tierOperation: true, escopoGestao: "essencial" })).toBe(true);
    expect(escopoEssencialAtivo({ ambienteSelbetti: false, tierOperation: true, escopoGestao: "essencial" })).toBe(false);
    expect(escopoEssencialAtivo({ ambienteSelbetti: true, tierOperation: false, escopoGestao: "essencial" })).toBe(false);
    expect(escopoEssencialAtivo({ ambienteSelbetti: true, tierOperation: true, escopoGestao: "completa" })).toBe(false);
    expect(escopoEssencialAtivo({ ambienteSelbetti: true, tierOperation: true })).toBe(false);
  });
  it("escopo nasce Completa e é escolha da cotação; limites de horas são parâmetros", () => {
    expect(ITSM_DEFAULTS.escopoGestao).toBe("completa");
    expect(CLIENT_PROFILE_CALCULATOR_FIELDS.has("escopoGestao")).toBe(true);
    expect(CLIENT_PROFILE_CALCULATOR_FIELDS.has("horasN3EssencialMin")).toBe(false);
    expect(CLIENT_PROFILE_CALCULATOR_FIELDS.has("horasN3EssencialMax")).toBe(false);
    expect([ITSM_DEFAULTS.horasN3EssencialMin, ITSM_DEFAULTS.horasN3EssencialMax]).toEqual([4, 20]);
  });
  it("rótulo da camada e limites de horas N3 seguem o escopo ativo", () => {
    const ess = { ...cenario, ambienteSelbetti: true, escopoGestao: "essencial" as const };
    expect(rotuloOperation(ess)).toBe("Smart Operation · Escopo Essencial");
    expect(rotuloOperation(cenario)).toBe("Smart Operation");
    expect(limitesHorasN3Operation(ess)).toEqual({ min: 4, max: 20 });
    expect(limitesHorasN3Operation({ ...ess, escopoGestao: "completa" })).toEqual({ min: 10, max: 30 });
    expect(limitesHorasN3Operation({ ...ess, ambienteSelbetti: false })).toEqual({ min: 10, max: 30 });
  });
  it("Essencial tem teto: com Performance ou Enterprise o escopo é Completa", () => {
    expect(escopoCompativel({ escopoGestao: "essencial" })).toBe("essencial");
    expect(escopoCompativel({ escopoGestao: "essencial", tierPerformance: true })).toBe("completa");
    expect(escopoCompativel({ escopoGestao: "essencial", tierEnterprise: true })).toBe("completa");
  });
});

describe("rotinaMultiplicador: regras de escopo", () => {
  const base: InventarioCounts = { qtdServidores: 5, qtdAtivosRede: 0, qtdBancosDados: 0, qtdSistemas: 0 };
  const rot = (extra: Partial<Rotina>): Rotina => ({
    id: "x", grupo: "G", rotina: "R", oferta: "Operation", unidade: "Ambiente", ativo: "Ambiente",
    abrangencia: "Ambiente", automacao: false, frequencia: "Mensal", chamadosMes: 1, cac: 0.2, ...extra,
  });
  it("somenteAmbienteSelbetti só entra em ambiente Selbetti", () => {
    const r = rot({ somenteAmbienteSelbetti: true });
    expect(rotinaMultiplicador(r, base, flags)).toBe(0);
    expect(rotinaMultiplicador(r, { ...base, ambienteSelbetti: true }, flags)).toBe(1);
  });
  it("no Essencial só entram rotinas marcadas; fora dele a marca não muda nada", () => {
    expect(rotinaMultiplicador(rot({}), { ...base, escopoEssencial: true }, flags)).toBe(0);
    expect(rotinaMultiplicador(rot({ essencial: true }), { ...base, escopoEssencial: true }, flags)).toBe(1);
    expect(rotinaMultiplicador(rot({ essencial: true }), base, flags)).toBe(rotinaMultiplicador(rot({}), base, flags));
  });
  it("o Essencial só remove: rotina essencial sem inventário continua fora", () => {
    const r = rot({ essencial: true, ativo: "Servidor" });
    expect(rotinaMultiplicador(r, { ...base, qtdServidores: 0, escopoEssencial: true }, flags)).toBe(0);
  });
  it("vale também para rotinas gerenciais", () => {
    expect(rotinaMultiplicador(rot({ gerencial: true }), { ...base, escopoEssencial: true }, flags)).toBe(0);
  });
});

describe("bucketGmuds", () => {
  it("sem opts fica como sempre", () => {
    const b = bucketGmuds(GMUDS_DEFAULT);
    expect(b.operation.map((g) => g.id)).toEqual(["gmud-1", "gmud-2", "gmud-3", "gmud-6"]);
    expect(b.performance.map((g) => g.id)).toEqual(["gmud-4", "gmud-5"]);
    expect(bucketGmuds(GMUDS_DEFAULT, { escopoEssencial: false })).toEqual(b);
  });
  it("no Essencial só as GMUDs marcadas", () => {
    const b = bucketGmuds(GMUDS_DEFAULT, { escopoEssencial: true });
    expect(b.operation.map((g) => g.id)).toEqual(["gmud-1", "gmud-6"]);
    expect(b.performance).toEqual([]);
  });
});

describe("critérios de aceite sobre o catálogo semente", () => {
  const cliente = entram(cenario);
  const selCompleta = { ...cenario, ambienteSelbetti: true };
  const selEssencial = { ...selCompleta, escopoGestao: "essencial" as const };
  it("ambiente do cliente: nenhuma rotina nova entra e o custo não depende do escopo guardado", () => {
    expect(cliente.filter((id) => NOVAS.includes(id))).toEqual([]);
    expect(extras({ ...cenario, escopoGestao: "essencial" })).toEqual(extras(cenario));
  });
  it("ambiente Selbetti + Completa: tudo que entrava mais as 4 rotinas novas", () => {
    expect(entram(selCompleta)).toEqual([...cliente, ...NOVAS].sort());
  });
  it("ambiente Selbetti + Essencial: só as rotinas essenciais", () => {
    expect(entram(selEssencial)).toEqual(ESSENCIAIS);
    expect(entram({ ...selEssencial, qtdAmbientesCloud: 0 })).toEqual(ESSENCIAIS.filter((id) => id !== "cl-2"));
  });
  it("Essencial custa menos em extras que Completa no mesmo ambiente", () => {
    expect(extras(selEssencial).custoTotal).toBeLessThan(extras(selCompleta).custoTotal);
  });
  it("desligar a marca com Essencial escolhido volta ao preço do ambiente do cliente", () => {
    const s = { ...selEssencial, ambienteSelbetti: false };
    expect(s.escopoGestao).toBe("essencial");
    expect(extras(s)).toEqual(extras(cenario));
    expect(computeITSMResults(s)).toEqual(computeITSMResults(cenario));
  });
});
