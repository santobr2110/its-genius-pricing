// Word da proposta do Pacote de Horas, gerado do mesmo ModeloPropostaPh da prévia (layoutVersao 1 = programático).
import { AlignmentType, BorderStyle, Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { A_CONFIRMAR, dataExtenso, type ModeloPropostaPh } from "./proposta";
import { gerarPropostaPhDocxV2 } from "./propostaDocxV2";

const COR = "17392F", FONTE = "Segoe UI";
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const run = (t: string, o: { bold?: boolean; size?: number; color?: string } = {}) =>
  new TextRun({ text: t, bold: o.bold, size: o.size ?? 22, color: o.color, font: FONTE, highlight: t.includes(A_CONFIRMAR) ? "yellow" : undefined });
const p = (t: string, o: { bold?: boolean; size?: number; color?: string } = {}) => new Paragraph({ children: [run(t, o)], spacing: { after: 120 } });
const bloco = (t: string) => t.split(/\n+/).map((l) => l.trim()).filter(Boolean).map((l) => p(l));
const borda = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
const cel = (t: string, o: { bold?: boolean; right?: boolean; fill?: string; span?: number } = {}) => new TableCell({
  columnSpan: o.span, shading: o.fill ? { fill: o.fill } : undefined, borders: { top: borda, bottom: borda, left: borda, right: borda },
  margins: { top: 60, bottom: 60, left: 100, right: 100 },
  children: [new Paragraph({ alignment: o.right ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [run(t, { bold: o.bold, size: 19 })] })],
});
const tabela = (cab: string[], linhas: string[][], total: string[]) => new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  rows: [new TableRow({ tableHeader: true, children: cab.map((h) => cel(h, { bold: true, fill: "E7EFEA" })) }),
    ...linhas.map((l) => new TableRow({ children: l.map((x, i) => cel(x, { right: i >= cab.length - 2 && i > 0 })) })),
    new TableRow({ children: total.map((x, i) => cel(x, { bold: true, right: i > 0 })) })],
});

export function documentoPropostaPh(m: ModeloPropostaPh): Document {
  const h = (n: number) => n.toLocaleString("pt-BR");
  const corpo = m.modalidade === "pacote"
    ? tabela(["Nível", "Tecnologias cobertas", "Horas", "Valor"], m.pacotes.map((i) => [i.nivel, i.tecnologias.join(", ") || "—", h(i.horas), brl(i.total)]), ["Total", "", h(m.horasTotal), brl(m.total)])
    : tabela(["Fase", "Atividade", "Tecnologia", "Horas"], m.fases.flatMap((f) => f.atividades.map((a) => [f.fase, a.atividade, a.tecnologia, h(a.horas)])), ["Total de horas", "", "", h(m.horasTotal)]);
  return new Document({ sections: [{ children: [
    p("PROPOSTA COMERCIAL", { bold: true, size: 36, color: COR }), p(m.titulo, { bold: true, size: 28, color: COR }),
    p(`Cliente: ${m.cliente}`), ...(m.contato ? [p(`A/C ${m.contato}${m.email ? ` · ${m.email}` : ""}`)] : []), p(`Proposta ${m.codigo} · ${m.cidade}, ${dataExtenso(m.data)}`),
    p("Descrição", { bold: true, size: 24, color: COR }), ...bloco(m.descricao),
    p(m.modalidade === "pacote" ? "Pacotes" : "Estrutura do projeto", { bold: true, size: 24, color: COR }), corpo,
    ...(m.modalidade === "consultoria" ? [p(`Investimento total: ${brl(m.total)}`, { bold: true })] : []),
    ...(m.modalidade === "pacote" ? [p(`Validade das horas: ${m.validadeHoras}`)] : []),
    p("Fora do escopo", { bold: true, size: 24, color: COR }), ...bloco(m.foraEscopo),
    ...(m.condicoesPagamento ? [p("Condições de pagamento", { bold: true, size: 24, color: COR }), ...bloco(m.condicoesPagamento)] : []),
    ...(m.observacoes ? [p("Observações", { bold: true, size: 24, color: COR }), ...bloco(m.observacoes)] : []),
    p(`Valores com impostos inclusos${m.tributos ? ` (ISS ${m.tributos.issPerc}% · PIS ${m.tributos.pisPerc}% · COFINS ${m.tributos.cofinsPerc}%)` : ""}. Proposta válida por ${m.validadeDias} dias.`),
  ] }] });
}

/** Emissões anteriores mantêm o gerador programático; novas usam a base SRE. */
export async function gerarPropostaPhDocx(m: ModeloPropostaPh): Promise<Blob> {
  switch (m.layoutVersao) {
    case 2: return gerarPropostaPhDocxV2(m);
    default: return Packer.toBlob(documentoPropostaPh(m));
  }
}
