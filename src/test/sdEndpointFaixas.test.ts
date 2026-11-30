import { describe, expect, it } from "vitest";
import { validarFaixasEndpoint } from "@/pages/serviceDesk/endpointFaixas";

describe("faixas de endpoint", () => {
  it("aceita faixas contíguas", () => {
    expect(validarFaixasEndpoint([{ de: 1, ate: 100, valor: 10 }, { de: 101, ate: null, valor: 8 }])).toEqual([]);
  });
  it("rejeita buraco", () => {
    expect(validarFaixasEndpoint([{ de: 1, ate: 100, valor: 10 }, { de: 150, ate: null, valor: 8 }]).length).toBeGreaterThan(0);
  });
  it("rejeita sobreposição", () => {
    expect(validarFaixasEndpoint([{ de: 1, ate: 100, valor: 10 }, { de: 90, ate: 200, valor: 8 }]).length).toBeGreaterThan(0);
  });
});
