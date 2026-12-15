import { describe, it, expect } from "vitest";
import { paramsFromRows, type BodyshopCargo } from "@/lib/bodyshop/calc";
import { computeLinhaBS, montarEntradas, type LinhaBS } from "@/lib/bodyshop/carrinho";
import { DEFAULT_COMISSAO_TIERS as tiers } from "@/lib/comissaoRentabilidade";
import { ABA_CARGOS, ABA_CUSTO, globaisCotacaoNova, montarExportCargos, valorDaCelula } from "@/lib/bodyshop/exportCargos";

const p = paramsFromRows([]); // 62% / R$ 1.381 / 5%
const tax = { pisPerc: 1.65, cofinsPerc: 7.6, issPerc: 2 };
const vazio = { beneficios_mensais: null, encargos_perc: null, indiretos_perc: null, horas_mensais: null, piso_rentabilidade_perc: null, codigo_produto: null };
const cargo: BodyshopCargo = { id: "a", slug: "analista", cargo: "Analista", area: "TI", nivel_num: 3, senioridade: "Sênior", salario_c1: null, salario_c2: null, salario_c3: 10000, salario_c4: null, salario_c5: null, salario_c6: null, ...vazio, part_number_interno: "PN-1", vigencia_inicio: "2026-01-01", vigencia_fim: null, ativo: true, ordem: 0, campos_a_confirmar: [] };
const excecao: BodyshopCargo = { ...cargo, id: "b", slug: "arquiteto", cargo: "Arquiteto", encargos_perc: 70 };
const inativo: BodyshopCargo = { ...cargo, id: "c", slug: "estagiario", cargo: "Estagiário", ativo: false, salario_c3: null };
const IR = 10.3;
const exportar = () => montarExportCargos([cargo, excecao, inativo], [], p, tiers, () => tax, "Joinville", { irpjCsllPerc: IR, agora: new Date(2026, 11, 15, 9, 46) });
const aba = (nome: string) => exportar().abas.find((a) => a.nome === nome)!;

describe("BodyShop — exportação de cargos e salários", () => {
  it("C3 de R$ 10.000 custa R$ 18.460,05 e o preço de tabela é o vendaTabela do motor", () => {
    const custo = aba(ABA_CUSTO);
    const linha = custo.linhas.find((l) => valorDaCelula(custo, l, "Cargo") === "Analista")!;
    expect(valorDaCelula(custo, linha, "Faixa")).toBe("C3");
    expect(Number(valorDaCelula(custo, linha, "Custo mensal por profissional"))).toBeCloseTo(18460.05, 2);
    const l: LinhaBS = { id: "x", cargoId: "a", faixa: "c3", quantidade: 1, regime: "integral", horasLinha: null, descontoPerc: 0, formato: "presencial" };
    const res = computeLinhaBS(montarEntradas([l], [cargo], p, () => tax)[0], globaisCotacaoNova(p, IR), tiers);
    expect(res.erros).toEqual([]);
    expect(valorDaCelula(custo, linha, "Preço de tabela mensal")).toBe(res.vendaTabela);
    expect(valorDaCelula(custo, linha, "Valor-hora de venda")).toBe(res.vendaTabela / 176);
    expect(valorDaCelula(custo, linha, "Rentabilidade resultante %")).toBe(res.rentabilidadePerc);
  });
  it("faixa sem salário não gera linha de custo e preço", () => {
    const custo = aba(ABA_CUSTO);
    expect(custo.linhas).toHaveLength(2); // Analista C3 e Arquiteto C3; o inativo não tem salário
    expect(custo.linhas.every((l) => valorDaCelula(custo, l, "Faixa") === "C3")).toBe(true);
    expect(custo.linhas.some((l) => valorDaCelula(custo, l, "Cargo") === "Estagiário")).toBe(false);
  });
  it("exceção de encargos aparece com o valor do cargo e a origem certa", () => {
    const cargos = aba(ABA_CARGOS);
    const exc = cargos.linhas.find((l) => valorDaCelula(cargos, l, "Cargo") === "Arquiteto")!;
    expect(valorDaCelula(cargos, exc, "Encargos %")).toBe(70);
    expect(valorDaCelula(cargos, exc, "Origem encargos")).toBe("exceção do cargo");
    const normal = cargos.linhas.find((l) => valorDaCelula(cargos, l, "Cargo") === "Analista")!;
    expect(valorDaCelula(cargos, normal, "Encargos %")).toBe(62);
    expect(valorDaCelula(cargos, normal, "Origem encargos")).toBe("parâmetro");
  });
  it("cargo inativo aparece na aba de cargos com ativo = não", () => {
    const cargos = aba(ABA_CARGOS);
    expect(cargos.linhas).toHaveLength(3);
    const l = cargos.linhas.find((x) => valorDaCelula(cargos, x, "Cargo") === "Estagiário")!;
    expect(valorDaCelula(cargos, l, "Ativo")).toBe("não");
    expect(valorDaCelula(cargos, l, "Salário C3")).toBeNull();
  });
  it("nome do arquivo segue BodyShop_Cargos_Salarios_AAAA-MM-DD.xlsx", () => {
    expect(exportar().nomeArquivo).toBe("BodyShop_Cargos_Salarios_2026-12-15.xlsx");
  });
});
