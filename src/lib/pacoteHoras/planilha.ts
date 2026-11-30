// Planilha padrão da Consultoria pontual: gerada do cadastro vivo, para a lista de tecnologias nunca divergir.
import * as XLSX from "xlsx";
import type { PhNivel, PhTecnologia } from "./calc";
import type { AtividadePh } from "./carrinho";

export const COLUNAS = ["Fase", "Atividade/Escopo", "Tecnologia", "Horas", "Premissa/Observação"] as const;

export function gerarPlanilhaPadrao(niveis: PhNivel[], tecs: PhTecnologia[]): XLSX.WorkBook {
  const nv = new Map(niveis.map((n) => [n.id, n.nome]));
  const ativas = tecs.filter((t) => t.ativo);
  const wb = XLSX.utils.book_new();
  const at = XLSX.utils.aoa_to_sheet([[...COLUNAS], ["1. Levantamento", "Exemplo: análise do ambiente", ativas[0]?.nome ?? "", 8, ""]]);
  at["!cols"] = [{ wch: 22 }, { wch: 50 }, { wch: 32 }, { wch: 8 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, at, "Atividades");
  const tc = XLSX.utils.aoa_to_sheet([["Família", "Tecnologia", "Nível"], ...ativas.map((t) => [t.familia, t.nome, nv.get(t.nivel_id) ?? ""])]);
  tc["!cols"] = [{ wch: 18 }, { wch: 34 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, tc, "Tecnologias");
  const ins = XLSX.utils.aoa_to_sheet([
    ["Instruções"], ["1. Preencha a aba Atividades, uma atividade por linha."],
    ["2. Na coluna Tecnologia, use exatamente um nome da aba Tecnologias (somente leitura)."],
    ["3. Horas: número inteiro maior que zero. Fase é obrigatória."],
    ["4. O nível e o custo vêm do cadastro: não informe preço."],
    ["5. Importe o arquivo em Pacote de Horas › Consultoria pontual › Importar planilha."],
  ]);
  XLSX.utils.book_append_sheet(wb, ins, "Instruções");
  return wb;
}

export function baixarPlanilhaPadrao(niveis: PhNivel[], tecs: PhTecnologia[]) {
  XLSX.writeFile(gerarPlanilhaPadrao(niveis, tecs), "pacote-horas-consultoria-modelo.xlsx");
}

export interface LinhaImportada { linha: number; fase: string; atividade: string; tecnologia: string; tecnologiaId: string | null; horas: number; observacao: string; erros: string[] }

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

export function validarLinha(l: Omit<LinhaImportada, "erros" | "tecnologiaId">, tecs: PhTecnologia[]): LinhaImportada {
  const erros: string[] = [];
  const t = tecs.find((x) => norm(x.nome) === norm(l.tecnologia));
  if (!l.fase.trim()) erros.push("Fase vazia");
  if (!t) erros.push("Tecnologia inexistente"); else if (!t.ativo) erros.push("Tecnologia inativa");
  if (!Number.isInteger(l.horas) || l.horas <= 0) erros.push("Horas deve ser inteiro > 0");
  return { ...l, tecnologiaId: t && t.ativo ? t.id : null, erros };
}

export function lerPlanilha(buf: ArrayBuffer, tecs: PhTecnologia[]): LinhaImportada[] {
  const wb = XLSX.read(buf, { type: "array" });
  const ws = wb.Sheets["Atividades"] ?? wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
  return rows.slice(1).map((r, i) => ({ r, i })).filter(({ r }) => r.some((c) => String(c).trim() !== ""))
    .map(({ r, i }) => validarLinha({ linha: i + 2, fase: String(r[0] ?? ""), atividade: String(r[1] ?? ""), tecnologia: String(r[2] ?? ""),
      horas: Number(String(r[3]).replace(",", ".")), observacao: String(r[4] ?? "") }, tecs));
}

export const paraAtividades = (ls: LinhaImportada[], novoId: () => string): AtividadePh[] =>
  ls.filter((l) => !l.erros.length).map((l) => ({ id: novoId(), fase: l.fase.trim(), atividade: l.atividade.trim(), tecnologiaId: l.tecnologiaId!, horas: l.horas, observacao: l.observacao.trim() || undefined }));
