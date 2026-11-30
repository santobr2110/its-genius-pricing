import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { lerPlanilha, linhasDaIa } from "@/lib/pacoteHoras/planilha";
import type { PhTecnologia } from "@/lib/pacoteHoras/calc";

const tecs = [{ id: "t1", nome: "Oracle", ativo: true }, { id: "t2", nome: "Zabbix", ativo: true }] as PhTecnologia[];
const buf = (rows: unknown[][]) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Plan1"); return XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer; };

describe("importador de planilha PH", () => {
  it("reconhece cabeçalhos com outros nomes e fora de ordem, herdando a fase", () => {
    const r = lerPlanilha(buf([["Projeto X"], ["Esforço (h)", "Tarefa", "Etapa", "Stack"], [8, "Instalar", "Setup", "oracle"], [4, "Tunar", "", "Zabbix"], ["", "Total", "", ""]]), tecs);
    expect(r.estruturaReconhecida).toBe(true);
    expect(r.linhas.map((l) => [l.fase, l.atividade, l.tecnologiaId, l.horas, l.erros.length])).toEqual([["Setup", "Instalar", "t1", 8, 0], ["Setup", "Tunar", "t2", 4, 0]]);
  });
  it("sem colunas reconhecíveis, devolve a estrutura como não reconhecida", () => {
    expect(lerPlanilha(buf([["a", "b"], [1, 2]]), tecs).estruturaReconhecida).toBe(false);
  });
  it("sugestão da IA com id fora do catálogo vira erro de tecnologia", () => {
    const [l] = linhasDaIa([{ linhaPlanilha: 3, fase: "F", atividade: "A", tecnologiaId: "", tecnologiaOriginal: "Mainframe", horas: 5, observacao: "", confianca: "baixa", nota: "" }], tecs);
    expect(l.erros).toContain("Tecnologia inexistente");
  });
});
