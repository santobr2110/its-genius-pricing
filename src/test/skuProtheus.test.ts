import { describe, expect, it } from "vitest";
import { ehCodigoSku, familiaDoCodigo, nomeDoDescritivo, validarNovoSku } from "@/lib/pricing/sku";
import { aliquotasEfetivas, descritivoSkuFactory, resolveTaxRates, substituidosPorUltimo, taxPorProdutoFactory, type TaxCode } from "@/lib/pricing/taxRates";
import { paramsFromRows, type ZabbixSubscription } from "@/lib/zabbix/calc";
import { computeCarrinhoZbx, congelar, entradasDoSnapshot, montarEntradas, type GlobaisZbx } from "@/lib/zabbix/carrinho";
import { DEFAULT_COMISSAO_TIERS } from "@/lib/comissaoRentabilidade";
import { resolverFiscalITO } from "@/lib/pricing/itoFiscal";
import { ITSM_DEFAULTS } from "@/hooks/useITSMCalculator";
import { produtoPorFormato } from "@/lib/bodyshop/calc";

const DESC = "SELB - ITS - SERV - ITO - SMART OPERATION - M3";
const code = (codigo: string, sc: string, extra: Partial<TaxCode> = {}): TaxCode => ({ id: codigo, codigo, nome: codigo, descricao: null, lc116_item: null, ativo: true, a_confirmar: false, ofertas: ["zabbix", "smart-ito"], service_code_id: sc, usa_aliquota_propria: false, ...extra });
const codes: TaxCode[] = [
  code("ZBX2", "s105", { substituido_por: "ITS-OBS-ZSB-GLD" }),
  code("ITS-OBS-ZSB-GLD", "s105", { descritivo_sku: "SELB - ITS - SERV - OBSERVABILIDADE - ZABBIX SUBSCRICAO - GOLD" }),
  code("ZBX6", "s802"), code("ITS-OBS-ZAC-ANL", "s802", { descritivo_sku: "SELB - ITS - SERV - OBSERVABILIDADE - ZABBIX ACADEMY - ASSINATURA ANUAL" }),
  code("ITS-ITO-OPR-M3", "s107", { nome: "Smart Operation - M3", descritivo_sku: DESC }),
];
const servico = (id: string, lc: string, pis: number, cofins: number) => ({ id, lc116_item: lc, descricao: null, pis_perc: pis, cofins_perc: cofins, ativo: true, a_confirmar: false });
const issDe = (sc: string, iss: number) => ({ id: `i${sc}`, service_code_id: sc, municipio: "Joinville", iss_perc: iss, vigencia_inicio: "2000-01-01", vigencia_fim: null, a_confirmar: false });
const rates = aliquotasEfetivas(codes, [], [servico("s105", "1.05", 0.65, 3), servico("s802", "8.02", 1.65, 7.6), servico("s107", "1.07", 0.65, 3)], [issDe("s105", 2), issDe("s802", 3), issDe("s107", 2)]);
const tax = taxPorProdutoFactory("Joinville", "2026-12-15", codes, rates);

describe("Código SKU do Protheus — formato", () => {
  it("aceita ITS-FAMÍLIA-OFERTA com variante opcional", () => {
    expect(validarNovoSku({ codigo: "ITS-ITO-OPR-M3", descritivo: DESC }, [])).toEqual([]);
    expect(validarNovoSku({ codigo: "ITS-ITO-IMP", descritivo: DESC }, [])).toEqual([]);
    expect(ehCodigoSku("ITS-OBS-ZSB-GLD")).toBe(true);
  });
  it("recusa ITS-ITO-XYZ-1234 pelo formato", () => {
    expect(validarNovoSku({ codigo: "ITS-ITO-XYZ-1234", descritivo: DESC }, []).join(" ")).toMatch(/Formato inválido/);
  });
  it("recusa código que já existe", () => {
    expect(validarNovoSku({ codigo: "ITS-ITO-OPR-M3", descritivo: DESC }, ["ITS-ITO-OPR-M3"]).join(" ")).toMatch(/já existe/);
  });
  it("exige descritivo em maiúsculas, sem acento e com até 100 caracteres", () => {
    expect(validarNovoSku({ codigo: "ITS-ITO-IMP", descritivo: "Selb - Its" }, []).join(" ")).toMatch(/maiúsculas/);
    expect(validarNovoSku({ codigo: "ITS-ITO-IMP", descritivo: "SELB - IMPLANTAÇÃO" }, []).join(" ")).toMatch(/acentos/);
    expect(validarNovoSku({ codigo: "ITS-ITO-IMP", descritivo: "A".repeat(101) }, []).join(" ")).toMatch(/limite é 100/);
  });
  it("códigos antigos não são SKU", () => {
    for (const c of ["TMP-01", "900-0315P", "ZBX2", "SRE", "PH", "BS", ""]) expect(ehCodigoSku(c)).toBe(false);
  });
  it("deriva família e nome do descritivo", () => {
    expect(familiaDoCodigo("ITS-ITO-OPR-M3")).toBe("ITO");
    expect(familiaDoCodigo("ITS-OBS-ZSA")).toBe("OBSERVABILIDADE");
    expect(nomeDoDescritivo(DESC)).toBe("Smart Operation - M3");
  });
});

describe("Troca de código não muda preço", () => {
  const sub = (part: string, codigo: string, categoria: "suporte" | "academy" = "suporte"): ZabbixSubscription => ({
    id: part, slug: part, part_number: part, nome: part, categoria, unidade: "servidor", nivel: "Gold", venda_brl: 10000, lista_usd: 1000, lista_brl: null,
    ro_perc: null, sem_ro_perc: null, pgto30_ro_perc: null, pgto30_sem_ro_perc: null, permite_quantidade: true, quantidade_maxima: null,
    codigo_produto: codigo, descricao: null, piso_rentabilidade_perc: null, ativo: true, ordem: 1, campos_a_confirmar: [], custo_brl: null,
  } as unknown as ZabbixSubscription);
  const g: GlobaisZbx = { cenario: { temRO: true, pagamento30d: true }, comissaoFixaPerc: null, retencaoPerc: 5, irpjCsllPerc: 10.34, encFinancPerc: 0, descontoTotalPerc: 0 };
  const linhas = [{ id: "a", subscriptionId: "SVR", quantidade: 1, descontoPerc: 0 }, { id: "b", subscriptionId: "PRX", quantidade: 2, descontoPerc: 0 }];
  const calc = (codigo: string) => {
    const ent = montarEntradas(linhas, [sub("SVR", codigo), { ...sub("PRX", codigo), id: "PRX" }].map((s, k) => ({ ...s, id: k ? "PRX" : "SVR" })), paramsFromRows([]), tax, descritivoSkuFactory(codes));
    return { ent, res: computeCarrinhoZbx(ent, g, DEFAULT_COMISSAO_TIERS) };
  };
  it("Gold com 1 servidor e 2 proxies: mesmo preço e ITS-OBS-ZSB-GLD congelado nas duas linhas", () => {
    const antes = calc("ZBX2"), depois = calc("ITS-OBS-ZSB-GLD");
    expect(depois.res.precoFinalTotal).toBe(antes.res.precoFinalTotal);
    expect(depois.res.lucroTotal).toBe(antes.res.lucroTotal);
    const snap = congelar(depois.ent, g, "Joinville", 5.5, "u");
    expect(snap.itens.map((i) => i.codigoProduto)).toEqual(["ITS-OBS-ZSB-GLD", "ITS-OBS-ZSB-GLD"]);
    expect(snap.itens[0].descritivoSku).toBe("SELB - ITS - SERV - OBSERVABILIDADE - ZABBIX SUBSCRICAO - GOLD");
    expect(entradasDoSnapshot(snap)[1].descritivoSku).toBe(snap.itens[1].descritivoSku);
  });
  it("cotação congelada com código antigo fica sem descritivo e com o mesmo código", () => {
    const snap = congelar(calc("ZBX2").ent, g, "Joinville", 5.5, "u");
    expect(snap.itens[0].codigoProduto).toBe("ZBX2");
    expect("descritivoSku" in snap.itens[0]).toBe(false);
  });
  it("Academy só troca de SKU com academy_sku_ativo ligado", () => {
    const aca = [{ ...sub("ACA-ZBX-ANN", "ZBX6", "academy"), id: "A" }];
    const l = [{ id: "x", subscriptionId: "A", quantidade: 1, descontoPerc: 0 }];
    const off = montarEntradas(l, aca, paramsFromRows([{ key: "academy_sku_ativo", value: false }]), tax);
    const on = montarEntradas(l, aca, paramsFromRows([{ key: "academy_sku_ativo", value: true }]), tax);
    expect(montarEntradas(l, aca, paramsFromRows([]), tax)[0].codigoProduto).toBe("ZBX6");
    expect(off[0].codigoProduto).toBe("ZBX6");
    expect(on[0].codigoProduto).toBe("ITS-OBS-ZAC-ANL");
  });
});

describe("SKU nas ofertas", () => {
  it("Smart ITO: Operation M3 mostra ITS-ITO-OPR-M3 com descritivo e as mesmas alíquotas", () => {
    const state = { ...ITSM_DEFAULTS, modeloObservabilidade: "niveis" as const, nivelObservabilidade: "M3" as const, tierMonitor: true, tierFlow: true, tierOperation: true, tierPerformance: false, tierEnterprise: false };
    const f = resolverFiscalITO(state, { "Operation.M3": "ITS-ITO-OPR-M3" }, "Joinville", "2026-12-15", codes, rates);
    expect(f).toMatchObject({ codigo: "ITS-ITO-OPR-M3", descritivoSku: DESC, pisPerc: 0.65, cofinsPerc: 3, issPerc: 2 });
  });
  it("BodyShop: remoto e presencial resolvem os SKUs dos parâmetros", () => {
    const p = { produtoRemoto: "ITS-ITO-BSH-REM", produtoPresencial: "ITS-ITO-BSH-PRE", formatoPadrao: "presencial" as const };
    expect(produtoPorFormato("remoto", p)).toBe("ITS-ITO-BSH-REM");
    expect(produtoPorFormato("presencial", p)).toBe("ITS-ITO-BSH-PRE");
  });
  it("códigos substituídos vão para o fim e herdam as mesmas alíquotas do SKU", () => {
    expect(substituidosPorUltimo(codes).at(-1)?.codigo).toBe("ZBX2");
    expect(resolveTaxRates("ZBX2", "Joinville", "2026-12-15", codes, rates)).toMatchObject({ pisPerc: 0.65, cofinsPerc: 3, issPerc: 2 });
    expect(tax("ITS-OBS-ZSB-GLD")).toEqual(tax("ZBX2"));
  });
});
