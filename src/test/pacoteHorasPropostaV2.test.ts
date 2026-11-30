import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { computeCarrinhoPh, type EntradaItemPh, type GlobaisPh } from "@/lib/pacoteHoras/carrinho";
import { paramsFromRows } from "@/lib/pacoteHoras/calc";
import { montarModeloPropostaPh } from "@/lib/pacoteHoras/proposta";
import { renderizarTemplatePh } from "@/lib/pacoteHoras/propostaDocxV2";
import { gerarPropostaPhDocx } from "@/lib/pacoteHoras/propostaDocx";

const entrada: EntradaItemPh = { itemId: "a", fase: "Implantação", rotulo: "Configurar Oracle", nivelNome: "Premium", tecnologias: ["Oracle"], horas: 40, custoHora: 135, pctGp: 20, custoHoraGp: 135, rentabilidadeAlvoPerc: 30, descontoPerc: 0, codigoProduto: "PH", tax: { pisPerc: 0.65, cofinsPerc: 3, issPerc: 3 } };
const globais: GlobaisPh = { comissaoFixaPerc: 5, retencaoPerc: 5, irpjCsllPerc: 10.34, irpjCsllConvencao: "padrao_site", encFinancPerc: 0, descontoTotalPerc: 0, campanha: null, pisoPerc: 20 };
const carrinho = computeCarrinhoPh([entrada], globais, []);
const modelo = (modalidade: "pacote" | "consultoria") => montarModeloPropostaPh({ carrinho, modalidade, params: paramsFromRows([]), textos: { proposta_pacote_titulo: "Pacote {nivel}", proposta_pacote_descricao: "Cobertura: {tecnologias}", proposta_consultoria_titulo: "Projeto Oracle", proposta_consultoria_descricao: "Implantação de {horas} horas", proposta_confidencialidade: "Texto aprovado", produto_padrao: "PH" }, codigo: "ITS-PH-TEST", cliente: "Cliente de teste", hoje: new Date("2026-11-30T12:00:00Z"), consultor: "Gerente", salesforce: "123", atividadesObs: { a: "Executar após validação" } });

describe("Proposta PH — versão Selbetti SRE", () => {
  it("congela valores e conteúdo sem depender de alterações posteriores nos parâmetros", () => {
    const m = modelo("pacote");
    expect(m.layoutVersao).toBe(2);
    expect(m.total).toBe(carrinho.precoFinalTotal);
    expect(m.pacotes[0].horas).toBe(40);
    expect(m.pacotes[0].tecnologias).toEqual(["Oracle"]);
    expect(m.demonstrativo?.total).toBe(Math.round(carrinho.precoFinalTotal * 100) / 100);
    expect(m.conteudoTemplate?.produto_padrao).toBe("PH");
    const congelado = JSON.parse(JSON.stringify(m));
    const novoResultado = computeCarrinhoPh([{ ...entrada, custoHora: 999 }], globais, []);
    expect(novoResultado.precoFinalTotal).not.toBe(congelado.total);
    expect(congelado.total).toBe(carrinho.precoFinalTotal);
  });
  it("preserva as horas técnicas e as observações por atividade sem expor GP ou custos internos", () => {
    const m = modelo("consultoria");
    expect(carrinho.horasGp).toBe(8);
    expect(m.horasTotal).toBe(40);
    expect(m.fases[0].atividades[0].horas).toBe(40);
    expect(m.fases[0].atividades[0].observacao).toBe("Executar após validação");
    expect(m).not.toHaveProperty("horasGp");
    expect(m).not.toHaveProperty("custoTotal");
  });
  it.each(["pacote", "consultoria"] as const)("renderiza o documento %s a partir do template sem erro", (modalidade) => {
    renderizarTemplatePh(readFileSync("public/templates/proposta-ph-template.docx"), modelo(modalidade)).generate({ type: "uint8array" });
  });
  it("emissão histórica layout 1 continua disponível sem buscar o template", async () => {
    const m = { ...modelo("pacote"), layoutVersao: 1 };
    const antes = JSON.stringify(m);
    const blob = await gerarPropostaPhDocx(m);
    expect(blob.size).toBeGreaterThan(0);
    expect(JSON.stringify(m)).toBe(antes);
  });
});