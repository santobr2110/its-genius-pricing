import { describe, expect, it } from "vitest";
import { CONFIG_ZBX_PADRAO, congelar, computeCarrinhoZbx, entradasDoSnapshot, globaisDoSnapshot, linhasDoSnapshot, snapshotParaSalvar, type EntradaLinha, type GlobaisZbx } from "@/lib/zabbix/carrinho";
import { DEFAULT_COMISSAO_TIERS } from "@/lib/comissaoRentabilidade";

const entrada: EntradaLinha = {
  linhaId: "l1", subscriptionId: "enterprise", partNumber: "SUP-ZBX-PRX-ENT", nome: "Enterprise", categoria: "suporte", unidade: "tier",
  vendaUnitaria: 789000, listaUsd: 92500, listaBrl: null, cambio: 5.5,
  descontos: { ro: 70, semRo: 55, pgto30Ro: 20, pgto30SemRo: 20 },
  origemDesconto: { ro: "categoria", semRo: "categoria", pgto30Ro: "categoria", pgto30SemRo: "categoria" },
  codigoProduto: "ZBX4", tax: { pisPerc: 0.65, cofinsPerc: 3, issPerc: 2 },
  quantidade: 3, descontoPerc: 63.61216730038022, permiteQuantidade: true, quantidadeMaxima: null, pisoRentabilidadePerc: 10,
};
const globais: GlobaisZbx = { cenario: { temRO: true, pagamento30d: true }, comissaoFixaPerc: null, retencaoPerc: 5, irpjCsllPerc: 10.34, encFinancPerc: 0, descontoTotalPerc: 0 };
const original = congelar([entrada], globais, "Joinville", 5.5, "qa", 0, new Date("2026-11-23T12:00:00Z"), DEFAULT_COMISSAO_TIERS);
const vivo = { ...entrada, descontos: { ...entrada.descontos, pgto30Ro: 40 } };
const salvar = (reavaliar = false) => snapshotParaSalvar(original, linhasDoSnapshot(original), CONFIG_ZBX_PADRAO, [vivo], globais, 5.5, "qa", DEFAULT_COMISSAO_TIERS, reavaliar);
const calcular = (s: typeof original) => computeCarrinhoZbx(entradasDoSnapshot(s), globaisDoSnapshot(s), s.comissaoTiers ?? DEFAULT_COMISSAO_TIERS);

describe("salvar dados comerciais de Subscrições Zabbix", () => {
  it("preserva snapshot, data, versão e desconto 20% apesar do catálogo 40%", () => {
    expect(salvar()).toBe(original);
    expect(salvar().itens[0].descontos.pgto30Ro).toBe(20);
    expect(salvar().versao).toBe(1);
  });
  it("mantém venda 861300, custo 366300 e ROI 27,94% após salvar e reabrir", () => {
    const r = calcular(JSON.parse(JSON.stringify(salvar())));
    expect(r.precoFinalTotal).toBeCloseTo(861300, 2);
    expect(r.custoTotal).toBeCloseTo(366300, 2);
    expect(r.rentabilidadePerc).toBeCloseTo(27.94, 2);
    expect(r.linhas[0].comissaoPerc).toBe(8.54);
  });
  it("aplica 40% e ROI 36,13% somente ao confirmar reavaliação", () => {
    const s = salvar(true);
    expect(s.versao).toBe(2);
    expect(s.itens[0].descontos.pgto30Ro).toBe(40);
    expect(calcular(s).custoTotal).toBeCloseTo(274725, 2);
    expect(calcular(s).rentabilidadePerc).toBeCloseTo(36.13, 2);
  });
  it("congela edições financeiras reais e novas cotações", () => {
    const linhas = [{ ...linhasDoSnapshot(original)[0], quantidade: 4 }];
    const s = snapshotParaSalvar(original, linhas, CONFIG_ZBX_PADRAO, [{ ...vivo, quantidade: 4 }], globais, 5.5, "qa", DEFAULT_COMISSAO_TIERS);
    expect(s.versao).toBe(2);
    expect(s.itens[0].quantidade).toBe(4);
    const nova = snapshotParaSalvar(null, linhas, CONFIG_ZBX_PADRAO, [vivo], globais, 5.5, "qa", DEFAULT_COMISSAO_TIERS);
    expect(nova.versao).toBe(1);
    expect(nova.itens[0].descontos.pgto30Ro).toBe(40);
  });
});