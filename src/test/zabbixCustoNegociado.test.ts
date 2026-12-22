import { describe, expect, it } from "vitest";
import { DEFAULT_COMISSAO_TIERS } from "@/lib/comissaoRentabilidade";
import { computeCarrinhoZbx, congelar, entradasDoSnapshot, globaisDoSnapshot, linhasDoSnapshot, mesmasEntradas, snapshotParaSalvar, custoUnitario, type EntradaLinha, type GlobaisZbx } from "@/lib/zabbix/carrinho";

const e: EntradaLinha = {
  linhaId: "vale", subscriptionId: "enterprise", partNumber: "SUP-ZBX-PRX-ENT", nome: "Enterprise Tier",
  categoria: "suporte", unidade: "tier", vendaUnitaria: 525078.24, listaUsd: 92500, listaBrl: null, cambio: 5.5,
  descontos: { ro: 70, semRo: 55, pgto30Ro: 40, pgto30SemRo: 20 },
  origemDesconto: { ro: "categoria", semRo: "categoria", pgto30Ro: "sku", pgto30SemRo: "categoria" },
  publicTenderPerc: 35, codigoProduto: "ITS-OBS-ZSB-ENT", tax: { pisPerc: 0.65, cofinsPerc: 3, issPerc: 2 },
  quantidade: 1, descontoPerc: 0, permiteQuantidade: true, quantidadeMaxima: null, pisoRentabilidadePerc: 10,
  custoNegociado: { efetivoBrl: 187590, intermediarioBrl: 293410, motivo: "Condição final informada pelo cliente." },
};
const g: GlobaisZbx = { cenario: { temRO: false, pagamento30d: true, publicTender: true }, comissaoFixaPerc: null, retencaoPerc: 5, irpjCsllPerc: 10.34, encFinancPerc: 0, descontoTotalPerc: 0 };
describe("custo negociado exclusivo da cotação Vale", () => {
  it("preserva venda e custo finais sem reaplicar descontos do fornecedor", () => {
    const r = computeCarrinhoZbx([e], g, DEFAULT_COMISSAO_TIERS);
    expect(r.temErros).toBe(false);
    expect(r.precoFinalTotal).toBe(525078.24);
    expect(r.custoTotal).toBe(187590);
    expect(r.rentabilidadePerc).toBeCloseTo(33.52389563886707, 8);
    expect(r.lucroTotal).toBeCloseTo(176026.6812, 4);
    expect(r.linhas[0].comissaoPerc).toBe(9.76);
    expect(r.linhas[0].comissaoInstavel).toBe(false);
    expect(r.linhas[0].publicTender).toBe(true);
    expect(r.linhas[0].descBasePerc).toBe(35);
    expect(r.linhas[0].descPgtoPerc).toBe(20);
  });
  it("reabrir e salvar dados comerciais mantém o custo negociado congelado", () => {
    const snap = congelar([e], g, "Joinville", 5.5, "u", 0, new Date(), DEFAULT_COMISSAO_TIERS);
    const linhas = linhasDoSnapshot(snap);
    const config = { ...g.cenario, municipio: "Joinville", descontoTotalPerc: 0, encFinancPerc: null, convencao: "padrao_site" as const };
    const vivo = { ...e, custoNegociado: undefined, vendaUnitaria: 481000 };
    expect(mesmasEntradas(snap, linhas, config)).toBe(true);
    const salvo = snapshotParaSalvar(snap, linhas, config, [vivo], g, 5.5, "u", DEFAULT_COMISSAO_TIERS);
    expect(salvo).toBe(snap);
    expect(computeCarrinhoZbx(entradasDoSnapshot(salvo), globaisDoSnapshot(salvo), salvo.comissaoTiers!).custoTotal).toBe(187590);
    const reavaliado = snapshotParaSalvar(snap, linhas, config, [vivo], g, 5.5, "u", DEFAULT_COMISSAO_TIERS, true);
    expect(reavaliado.itens[0].custoNegociado).toBeUndefined();
    expect(custoUnitario(entradasDoSnapshot(reavaliado)[0], g.cenario)).toBe(264550);
  });
  it("sem condição negociada mantém a conta histórica do catálogo", () => {
    expect(custoUnitario({ ...e, custoNegociado: undefined }, g.cenario)).toBe(264550);
  });
  it("rejeita custo negociado negativo ou inválido", () => {
    for (const efetivoBrl of [-1, NaN, Infinity]) {
      expect(computeCarrinhoZbx([{ ...e, custoNegociado: { ...e.custoNegociado!, efetivoBrl } }], g, DEFAULT_COMISSAO_TIERS).temErros).toBe(true);
    }
  });
});