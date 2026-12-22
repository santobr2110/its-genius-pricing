import { describe, expect, it } from "vitest";
import { codigoSeguinte, inserirComCodigoLivre } from "@/lib/pricing/codigoCotacao";

const duplicado = { code: "23505", message: 'duplicate key value violates unique constraint "pricing_presets_quote_code_key"' };

describe("código de cotação único entre usuários", () => {
  it("avança a sequência mantendo o formato", () => {
    expect(codigoSeguinte("ITS-BS-20261222-001")).toBe("ITS-BS-20261222-002");
    expect(codigoSeguinte("ITS-BS-20261222-999")).toBe("ITS-BS-20261222-1000");
  });

  it("quando o código já é de outro usuário, grava com o próximo livre", async () => {
    const usados = new Set(["ITS-BS-20261222-001", "ITS-BS-20261222-002"]);
    const tentativas: string[] = [];
    const r = await inserirComCodigoLivre("ITS-BS-20261222-001", async (codigo) => {
      tentativas.push(codigo);
      return usados.has(codigo) ? { data: null, error: duplicado } : { data: { id: "x" }, error: null };
    });
    expect(tentativas).toEqual(["ITS-BS-20261222-001", "ITS-BS-20261222-002", "ITS-BS-20261222-003"]);
    expect(r).toEqual({ data: { id: "x" }, codigo: "ITS-BS-20261222-003" });
  });

  it("outros erros não são repetidos", async () => {
    let n = 0;
    const erro = { code: "42501", message: "permission denied" };
    await expect(inserirComCodigoLivre("ITS-BS-20261222-001", async () => { n++; return { data: null, error: erro }; })).rejects.toBe(erro);
    expect(n).toBe(1);
  });
});
