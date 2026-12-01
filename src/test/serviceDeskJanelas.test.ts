import { describe, expect, it } from "vitest";
import { rotulosJanela } from "@/lib/serviceDesk/janelas";

describe("SD11 — rótulos das janelas de volumetria", () => {
  it("24x7 com início 22h e 8h de madrugada", () => {
    const r = rotulosJanela({ janela: "24x7", horasNoturnas: 8, inicioNoturno: 22, horasTurno: 8 });
    expect(r.noturno).toContain("22h às 06h");
    expect(r.diurno).toContain("06h às 22h");
    expect(r.horasDiurnas).toBe(16);
  });
  it("aritmética modular: 23h + 8h = 07h", () => {
    expect(rotulosJanela({ janela: "24x7", horasNoturnas: 8, inicioNoturno: 23, horasTurno: 8 }).noturno).toContain("23h às 07h");
  });
  it("20h + 10h = 06h", () => {
    expect(rotulosJanela({ janela: "24x7", horasNoturnas: 10, inicioNoturno: 20, horasTurno: 8 }).noturno).toContain("20h às 06h");
  });
  it.each(["Comercial", "Estendida"] as const)("%s cita dias úteis e jornada, sem hora de início", (janela) => {
    const r = rotulosJanela({ janela, horasNoturnas: 8, inicioNoturno: 22, horasTurno: 8, diasUteis: 22 });
    expect(r.diurno).toContain("seg a sex");
    expect(r.diurno).toContain("8h/dia");
    expect(r.noturno).toBe("Fora do horário comercial");
    expect(`${r.diurno} ${r.noturno}`).not.toMatch(/\d{2}h às/);
  });
});
