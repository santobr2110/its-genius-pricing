// Gera o xlsx da exportação de cargos (exceljs sob demanda), com o mesmo banner e cabeçalho do Pacote de Horas.
import { celulaTipada, valorCelula, type AbaExport, type Celula, type ExportCargos, type TipoCelula } from "./exportCargos";

const VERDE = "FF00754A", FOREST = "FF17392F", ZEBRA = "FFF4F9F6", BORDA = "FFB9D6CA", LARANJA = "FFEF8943", BRANCO = "FFFFFFFF";
const FONTE = "Segoe UI";
const FORMATO: Record<TipoCelula, string | undefined> = { texto: undefined, moeda: '"R$" #,##0.00', perc: '0.00"%"', num: "0.00", inteiro: "0" };
const TIPO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export async function gerarPlanilhaCargos(exp: ExportCargos): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Selbetti ITS Pricing";
  const borda = { style: "thin" as const, color: { argb: BORDA } };
  const bordas = { top: borda, left: borda, bottom: borda, right: borda };
  const fill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, fgColor: { argb } });
  const cores = [VERDE, FOREST, VERDE, LARANJA];

  exp.abas.forEach((aba: AbaExport, k) => {
    const n = aba.colunas.length;
    const ws = wb.addWorksheet(aba.nome, { views: [{ state: "frozen", ySplit: 4, showGridLines: false }], properties: { tabColor: { argb: cores[k % cores.length] } } });
    ws.columns = aba.colunas.map((c) => ({ width: c.largura }));
    ws.mergeCells(1, 1, 1, n); ws.mergeCells(2, 1, 2, n);
    const t = ws.getCell(1, 1); t.value = aba.titulo;
    t.font = { name: FONTE, size: 16, bold: true, color: { argb: BRANCO } }; t.fill = fill(VERDE); t.alignment = { vertical: "middle", indent: 1 };
    const s = ws.getCell(2, 1); s.value = aba.subtitulo;
    s.font = { name: FONTE, size: 10, italic: true, color: { argb: BRANCO } }; s.fill = fill(FOREST); s.alignment = { vertical: "middle", indent: 1 };
    ws.getRow(1).height = 34; ws.getRow(2).height = 20; ws.getRow(3).height = 8;
    const cab = ws.getRow(4); cab.values = aba.colunas.map((c) => c.titulo); cab.height = 30;
    cab.eachCell((c) => {
      c.font = { name: FONTE, size: 10, bold: true, color: { argb: BRANCO } }; c.fill = fill(VERDE);
      c.alignment = { vertical: "middle", horizontal: "center", wrapText: true }; c.border = bordas;
    });
    aba.linhas.forEach((linha: Celula[], i) => {
      const r = ws.getRow(5 + i);
      aba.colunas.forEach((colDef, j) => {
        const bruto = linha[j];
        const valor = valorCelula(bruto);
        const tipo: TipoCelula = celulaTipada(bruto) ? bruto.tipo : colDef.tipo;
        const cell = r.getCell(j + 1);
        cell.value = valor === "" ? null : valor;
        const fmt = typeof valor === "number" ? FORMATO[tipo] : undefined;
        if (fmt) cell.numFmt = fmt;
        cell.border = bordas; cell.fill = fill(i % 2 ? ZEBRA : BRANCO);
        cell.font = { name: FONTE, size: 10, color: { argb: "FF1F2937" } };
        cell.alignment = { vertical: colDef.quebra ? "top" : "middle", horizontal: typeof valor === "number" ? "right" : "left", wrapText: !!colDef.quebra };
      });
    });
    ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: n } };
  });

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: TIPO_XLSX });
}

export async function baixarPlanilhaCargos(exp: ExportCargos) {
  const url = URL.createObjectURL(await gerarPlanilhaCargos(exp));
  const a = document.createElement("a"); a.href = url; a.download = exp.nomeArquivo;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
