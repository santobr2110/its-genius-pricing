// Planilha padrão da Consultoria pontual: gerada do cadastro vivo, para a lista de tecnologias nunca divergir.
import * as XLSX from "xlsx";
import type { PhNivel, PhTecnologia } from "./calc";
import type { AtividadePh } from "./carrinho";

export const COLUNAS = ["Fase", "Atividade/Escopo", "Tecnologia", "Horas", "Premissa/Observação"] as const;

const AZUL = "FF00754A", AZUL2 = "FF17392F", CLARO = "FFE6F1EC", ZEBRA = "FFF4F9F6", BORDA = "FFB9D6CA", LARANJA = "FFEF8943", BRANCO = "FFFFFFFF";
const FONTE = "Segoe UI";
const LINHAS_MODELO = 200;

/** Planilha padrão com identidade visual Selbetti (exceljs carregado sob demanda). */
export async function gerarPlanilhaPadrao(niveis: PhNivel[], tecs: PhTecnologia[]): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const nv = new Map(niveis.map((n) => [n.id, n.nome]));
  const ativas = tecs.filter((t) => t.ativo).sort((a, b) => a.familia.localeCompare(b.familia) || a.nome.localeCompare(b.nome));
  const wb = new ExcelJS.Workbook();
  wb.creator = "Selbetti ITS Pricing";
  const borda = { style: "thin" as const, color: { argb: BORDA } };
  const bordas = { top: borda, left: borda, bottom: borda, right: borda };
  const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });

  const banner = (ws: import("exceljs").Worksheet, ultimaCol: string, titulo: string, sub: string) => {
    ws.mergeCells(`A1:${ultimaCol}1`); ws.mergeCells(`A2:${ultimaCol}2`);
    const t = ws.getCell("A1"); t.value = titulo;
    t.font = { name: FONTE, size: 16, bold: true, color: { argb: BRANCO } }; t.fill = fill(AZUL);
    t.alignment = { vertical: "middle", indent: 1 };
    const s2 = ws.getCell("A2"); s2.value = sub;
    s2.font = { name: FONTE, size: 10, italic: true, color: { argb: BRANCO } }; s2.fill = fill(AZUL2);
    s2.alignment = { vertical: "middle", indent: 1 };
    ws.getRow(1).height = 34; ws.getRow(2).height = 20; ws.getRow(3).height = 8;
  };
  const cabecalho = (ws: import("exceljs").Worksheet, linha: number, nomes: string[]) => {
    const r = ws.getRow(linha); r.values = nomes; r.height = 24;
    r.eachCell((c) => {
      c.font = { name: FONTE, size: 10, bold: true, color: { argb: BRANCO } }; c.fill = fill(AZUL);
      c.alignment = { vertical: "middle", horizontal: "center", wrapText: true }; c.border = bordas;
    });
  };

  // Atividades — cabeçalho na linha 4 (importação localiza a linha "Fase")
  const at = wb.addWorksheet("Atividades", { views: [{ state: "frozen", ySplit: 4, showGridLines: false }], properties: { tabColor: { argb: AZUL } } });
  at.columns = [{ width: 24 }, { width: 56 }, { width: 36 }, { width: 10 }, { width: 44 }];
  banner(at, "E", "Selbetti  |  Pacote de Horas — Consultoria pontual", "Preencha uma atividade por linha. Campos com * são obrigatórios. Não informe preço: o custo vem do cadastro.");
  cabecalho(at, 4, ["Fase *", "Atividade/Escopo *", "Tecnologia *", "Horas *", "Premissa/Observação"]);
  const exemplo = ["1. Levantamento", "Exemplo: análise do ambiente atual", ativas[0]?.nome ?? "", 8, "Remova esta linha de exemplo"];
  const fimTec = 4 + Math.max(ativas.length, 1);
  for (let i = 0; i < LINHAS_MODELO; i++) {
    const r = at.getRow(5 + i); r.height = 20;
    if (i === 0) r.values = exemplo;
    for (let c = 1; c <= 5; c++) {
      const cell = r.getCell(c);
      cell.border = bordas; cell.fill = fill(i % 2 ? ZEBRA : BRANCO);
      cell.font = { name: FONTE, size: 10, italic: i === 0, color: { argb: i === 0 ? "FF7A869A" : "FF1F2937" } };
      cell.alignment = { vertical: "middle", horizontal: c === 4 ? "center" : "left", wrapText: c === 2 || c === 5 };
    }
    r.getCell(3).dataValidation = { type: "list", allowBlank: true, formulae: [`Tecnologias!$B$5:$B$${fimTec}`],
      showErrorMessage: true, errorStyle: "stop", errorTitle: "Tecnologia inválida", error: "Escolha uma tecnologia da lista (aba Tecnologias)." };
    r.getCell(4).dataValidation = { type: "whole", operator: "greaterThan", allowBlank: true, formulae: [0],
      showErrorMessage: true, errorTitle: "Horas inválidas", error: "Informe um número inteiro maior que zero." };
    r.getCell(4).numFmt = "0";
  }
  const tot = at.getRow(5 + LINHAS_MODELO); tot.height = 24;
  at.mergeCells(`A${tot.number}:C${tot.number}`);
  tot.getCell(1).value = "Total de horas";
  tot.getCell(4).value = { formula: `SUM(D5:D${4 + LINHAS_MODELO})` };
  for (let c = 1; c <= 5; c++) {
    const cell = tot.getCell(c);
    cell.fill = fill(CLARO); cell.border = { ...bordas, top: { style: "medium", color: { argb: LARANJA } } };
    cell.font = { name: FONTE, size: 11, bold: true, color: { argb: AZUL } };
    cell.alignment = { vertical: "middle", horizontal: c === 1 ? "right" : "center" };
  }
  at.autoFilter = { from: "A4", to: "E4" };

  // Tecnologias (referência)
  const tc = wb.addWorksheet("Tecnologias", { views: [{ state: "frozen", ySplit: 4, showGridLines: false }], properties: { tabColor: { argb: AZUL2 } } });
  tc.columns = [{ width: 22 }, { width: 40 }, { width: 14 }];
  banner(tc, "C", "Tecnologias disponíveis", "Lista gerada do cadastro oficial — somente consulta.");
  cabecalho(tc, 4, ["Família", "Tecnologia", "Nível"]);
  ativas.forEach((t, i) => {
    const r = tc.getRow(5 + i); r.values = [t.familia, t.nome, nv.get(t.nivel_id) ?? ""]; r.height = 18;
    r.eachCell({ includeEmpty: true }, (c) => {
      c.border = bordas; c.fill = fill(i % 2 ? ZEBRA : BRANCO);
      c.font = { name: FONTE, size: 10, color: { argb: "FF1F2937" } }; c.alignment = { vertical: "middle", horizontal: Number(c.col) === 3 ? "center" : "left" };
    });
  });
  tc.autoFilter = { from: "A4", to: "C4" };
  await tc.protect("", { autoFilter: true, sort: true, selectLockedCells: true });

  // Instruções
  const ins = wb.addWorksheet("Instruções", { views: [{ showGridLines: false }], properties: { tabColor: { argb: LARANJA } } });
  ins.columns = [{ width: 6 }, { width: 96 }];
  banner(ins, "B", "Como preencher", "Siga os passos abaixo antes de importar.");
  ["Preencha a aba Atividades, uma atividade por linha (até " + LINHAS_MODELO + " linhas).",
   "Na coluna Tecnologia, escolha na lista suspensa — os nomes vêm da aba Tecnologias.",
   "Horas: número inteiro maior que zero. Fase e Atividade são obrigatórias.",
   "O nível e o custo vêm do cadastro: não informe preço.",
   "Remova a linha de exemplo (em itálico) antes de importar.",
   "Importe em Pacote de Horas › Consultoria pontual › Importar planilha."].forEach((txt, i) => {
    const r = ins.getRow(5 + i); r.values = [i + 1, txt]; r.height = 24;
    const n = r.getCell(1); n.fill = fill(AZUL); n.font = { name: FONTE, bold: true, color: { argb: BRANCO } };
    n.alignment = { horizontal: "center", vertical: "middle" };
    const t = r.getCell(2); t.fill = fill(i % 2 ? ZEBRA : CLARO); t.font = { name: FONTE, size: 10, color: { argb: "FF1F2937" } };
    t.alignment = { vertical: "middle", indent: 1, wrapText: true }; t.border = { bottom: borda };
  });

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function baixarPlanilhaPadrao(niveis: PhNivel[], tecs: PhTecnologia[]) {
  const url = URL.createObjectURL(await gerarPlanilhaPadrao(niveis, tecs));
  const a = document.createElement("a"); a.href = url; a.download = "selbetti-pacote-horas-consultoria-modelo.xlsx"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  const ini = Math.max(0, rows.findIndex((r) => norm(String(r[0] ?? "")).replace("*", "").trim() === "fase"));
  return rows.slice(ini + 1).map((r, j) => ({ r, i: ini + j })).filter(({ r }) => r.some((c) => String(c).trim() !== "") && norm(String(r[0] ?? "")) !== "total de horas")
    .map(({ r, i }) => validarLinha({ linha: i + 2, fase: String(r[0] ?? ""), atividade: String(r[1] ?? ""), tecnologia: String(r[2] ?? ""),
      horas: Number(String(r[3]).replace(",", ".")), observacao: String(r[4] ?? "") }, tecs));
}

export const paraAtividades = (ls: LinhaImportada[], novoId: () => string): AtividadePh[] =>
  ls.filter((l) => !l.erros.length).map((l) => ({ id: novoId(), fase: l.fase.trim(), atividade: l.atividade.trim(), tecnologiaId: l.tecnologiaId!, horas: l.horas, observacao: l.observacao.trim() || undefined }));
