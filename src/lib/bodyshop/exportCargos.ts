// Exportação do catálogo de cargos e salários do BodyShop (somente leitura).
// Custo e preço saem do motor (montarEntradas/computeLinhaBS/memorialCusto); nada é recalculado aqui.
import { formatRentLabel, type ComissaoTier } from "@/lib/comissaoRentabilidade";
import { FAIXAS, resolverCargo, salarioFaixa, type BodyshopCargo, type BodyshopContent, type BodyshopParams, type OrigemValor } from "./calc";
import { CONFIG_BS_PADRAO, computeLinhaBS, memorialCusto, montarEntradas, type GlobaisBS, type LinhaBS, type TaxPercs } from "./carrinho";

export type TipoCelula = "texto" | "moeda" | "perc" | "num" | "inteiro";
export type ValorCelula = string | number | null;
export type Celula = ValorCelula | { valor: ValorCelula; tipo: TipoCelula };
export interface ColunaExport { titulo: string; tipo: TipoCelula; largura: number; quebra?: boolean }
export interface AbaExport { nome: string; titulo: string; subtitulo: string; colunas: ColunaExport[]; linhas: Celula[][] }
export interface ExportCargos { nomeArquivo: string; abas: AbaExport[] }

export interface OpcoesExportCargos {
  /** IR/CSLL corporativo, resolvido do cadastro central como no Configurador. */
  irpjCsllPerc: number;
  descritivoPorProduto?: (codigo: string) => string | undefined;
  usuario?: string;
  agora?: Date;
}

export const ABA_CARGOS = "Cargos e salários", ABA_CUSTO = "Custo e preço por faixa", ABA_CONTEUDO = "Conteúdo dos cargos", ABA_PARAMETROS = "Parâmetros";
export const ORIGEM_ROTULO: Record<OrigemValor, string> = { parametro: "parâmetro", cargo: "exceção do cargo" };

const col = (titulo: string, tipo: TipoCelula = "texto", largura = 16, quebra = false): ColunaExport => ({ titulo, tipo, largura, ...(quebra ? { quebra } : {}) });
const dataBr = (iso: string | null) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
const simNao = (v: boolean) => (v ? "sim" : "não");
const dois = (n: number) => String(n).padStart(2, "0");
const c = (valor: ValorCelula, tipo: TipoCelula): Celula => ({ valor, tipo });

/** Valor de uma célula pelo título da coluna (usado nos testes e em conferências). */
export function valorDaCelula(aba: AbaExport, linha: Celula[], titulo: string): ValorCelula {
  const i = aba.colunas.findIndex((k) => k.titulo === titulo);
  if (i < 0) throw new Error(`Coluna não encontrada: ${titulo}`);
  return valorCelula(linha[i]);
}
type Tipada = { valor: ValorCelula; tipo: TipoCelula };
export const celulaTipada = (v: Celula | undefined): v is Tipada => typeof v === "object" && v !== null;
export const valorCelula = (v: Celula | undefined): ValorCelula => (celulaTipada(v) ? v.valor : ((v as ValorCelula) ?? null));

/** Globais de uma cotação nova: mesma resolução do Configurador (useBodyshopResultado) sobre CONFIG_BS_PADRAO. */
export function globaisCotacaoNova(p: BodyshopParams, irpjCsllPerc: number): GlobaisBS {
  return {
    rentabilidadeAlvoPerc: CONFIG_BS_PADRAO.rentabilidadeAlvoPerc ?? p.rentabilidadeAlvoPerc,
    comissaoFixaPerc: p.comissaoFixaPerc, retencaoPerc: p.retencaoPerc, irpjCsllPerc,
    encFinancPerc: CONFIG_BS_PADRAO.encFinancPerc ?? p.encFinancPerc,
    descontoTotalPerc: CONFIG_BS_PADRAO.descontoTotalPerc, duracaoMeses: CONFIG_BS_PADRAO.duracaoMeses,
  };
}

export function montarExportCargos(
  cargos: BodyshopCargo[], contents: BodyshopContent[], params: BodyshopParams, tiers: ComissaoTier[],
  taxPorProduto: (codigo: string) => TaxPercs | null, municipio: string, opcoes: OpcoesExportCargos,
): ExportCargos {
  const agora = opcoes.agora ?? new Date();
  const g = globaisCotacaoNova(params, opcoes.irpjCsllPerc);

  // Aba 1 — cargos e salários (ativos e inativos)
  const abaCargos: AbaExport = {
    nome: ABA_CARGOS, titulo: "Selbetti  |  BodyShop — Cargos e salários",
    subtitulo: "Catálogo completo (ativos e inativos). Valor resolvido = parâmetro geral ou exceção do cargo.",
    colunas: [
      col("Cargo", "texto", 36), col("Área", "texto", 22), col("Nível", "inteiro", 8), col("Senioridade", "texto", 16), col("Slug", "texto", 30), col("Part number interno", "texto", 20),
      col("Ativo", "texto", 8), col("Vigência início", "texto", 14), col("Vigência fim", "texto", 14),
      ...FAIXAS.map((f) => col(`Salário ${f.toUpperCase()}`, "moeda", 15)),
      col("Encargos %", "perc", 12), col("Origem encargos", "texto", 18),
      col("Indiretos %", "perc", 12), col("Origem indiretos", "texto", 18),
      col("Benefícios mensais", "moeda", 16), col("Origem benefícios", "texto", 18),
      col("Horas mensais", "num", 12), col("Origem horas", "texto", 18),
      col("Piso de rentabilidade %", "perc", 14), col("Origem piso", "texto", 18),
      col("Campos a confirmar", "texto", 28, true),
    ],
    linhas: cargos.map((cg) => {
      const r = resolverCargo(cg, params);
      return [cg.cargo, cg.area ?? "", cg.nivel_num, cg.senioridade, cg.slug ?? "", cg.part_number_interno ?? "",
        simNao(cg.ativo), dataBr(cg.vigencia_inicio), dataBr(cg.vigencia_fim),
        ...FAIXAS.map((f) => salarioFaixa(cg, f)),
        r.encargosPerc.valor, ORIGEM_ROTULO[r.encargosPerc.origem],
        r.indiretosPerc.valor, ORIGEM_ROTULO[r.indiretosPerc.origem],
        r.beneficios.valor, ORIGEM_ROTULO[r.beneficios.origem],
        r.horasMensais.valor, ORIGEM_ROTULO[r.horasMensais.origem],
        r.pisoRentabilidadePerc.valor, ORIGEM_ROTULO[r.pisoRentabilidadePerc.origem],
        (cg.campos_a_confirmar ?? []).join(", ")];
    }),
  };

  // Aba 2 — uma linha sintética por cargo × faixa com salário, passada pelo motor
  const linhasCusto: Celula[][] = [];
  for (const cg of cargos) for (const f of FAIXAS) {
    if (salarioFaixa(cg, f) == null) continue;
    const linha: LinhaBS = { id: `${cg.id}:${f}`, cargoId: cg.id, faixa: f, quantidade: 1, regime: "integral", horasLinha: null, descontoPerc: 0, formato: "presencial" };
    const e = montarEntradas([linha], [cg], params, taxPorProduto, opcoes.descritivoPorProduto)[0];
    const res = computeLinhaBS(e, g, tiers), m = memorialCusto(e), ok = res.erros.length === 0;
    linhasCusto.push([e.cargo, e.area, e.nivelNum, e.senioridade, f.toUpperCase(),
      m.salarioProp, m.encargos, m.beneficios, m.indiretos, res.custoUnitario,
      e.tax?.pisPerc ?? null, e.tax?.cofinsPerc ?? null, e.tax?.issPerc ?? null,
      ok ? res.comissaoPerc : null, g.retencaoPerc, g.irpjCsllPerc, g.encFinancPerc, g.rentabilidadeAlvoPerc, ok ? res.sigma : null,
      ok ? res.vendaTabela : null, ok ? res.vendaTabela / e.horasLinha : null, ok ? res.rentabilidadePerc : null,
      res.erros.join(" ")]);
  }
  const abaCusto: AbaExport = {
    nome: ABA_CUSTO, titulo: "Selbetti  |  BodyShop — Custo e preço por faixa",
    subtitulo: `1 profissional, integral, presencial, sem escala, bilíngue, horas extras ou desconto. Município: ${municipio}. Valores de uma cotação nova.`,
    colunas: [
      col("Cargo", "texto", 36), col("Área", "texto", 22), col("Nível", "inteiro", 8), col("Senioridade", "texto", 16), col("Faixa", "texto", 8),
      col("Salário", "moeda", 15), col("Encargos", "moeda", 15), col("Benefícios", "moeda", 15), col("Indiretos", "moeda", 15), col("Custo mensal por profissional", "moeda", 18),
      col("PIS %", "perc", 10), col("COFINS %", "perc", 10), col("ISS %", "perc", 10), col("Comissão %", "perc", 12), col("Retenção %", "perc", 12),
      col("IR/CSLL %", "perc", 12), col("Encargos financeiros %", "perc", 14), col("Rentabilidade alvo %", "perc", 14), col("Σ %", "perc", 10),
      col("Preço de tabela mensal", "moeda", 18), col("Valor-hora de venda", "moeda", 16), col("Rentabilidade resultante %", "perc", 16),
      col("Observação", "texto", 40, true),
    ],
    linhas: linhasCusto,
  };

  // Aba 3 — conteúdo (a coluna descontinuada "entregaveis" não entra)
  const porCargo = new Map(contents.map((ct) => [ct.cargo_id, ct]));
  const abaConteudo: AbaExport = {
    nome: ABA_CONTEUDO, titulo: "Selbetti  |  BodyShop — Conteúdo dos cargos", subtitulo: "Descritivo cadastrado de cada cargo.",
    colunas: [col("Cargo", "texto", 34), col("Nível", "inteiro", 8),
      ...["Descrição", "Atividades", "Competências", "Formação", "Certificações", "Escopo de atuação", "Pré-requisitos", "Observações"].map((t) => col(t, "texto", 46, true))],
    linhas: cargos.map((cg) => {
      const ct = porCargo.get(cg.id);
      return [cg.cargo, cg.nivel_num, ct?.descricao ?? "", ct?.atividades ?? "", ct?.competencias ?? "", ct?.formacao ?? "", ct?.certificacoes ?? "", ct?.escopo_atuacao ?? "", ct?.pre_requisitos ?? "", ct?.observacoes ?? ""];
    }),
  };

  // Aba 4 — parâmetros usados
  const sku = (codigo: string) => opcoes.descritivoPorProduto?.(codigo) ?? "";
  const abaParametros: AbaExport = {
    nome: ABA_PARAMETROS, titulo: "Selbetti  |  BodyShop — Parâmetros da exportação", subtitulo: "Valores resolvidos usados no cálculo desta planilha.",
    colunas: [col("Parâmetro", "texto", 40), col("Valor", "texto", 26), col("Detalhe", "texto", 70, true)],
    linhas: [
      ["Data e hora da exportação", `${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()} ${dois(agora.getHours())}:${dois(agora.getMinutes())}`, ""],
      ["Usuário", opcoes.usuario ?? "", ""],
      ["Município usado", municipio, "Município padrão de uma cotação nova"],
      ["Produto presencial", params.produtoPresencial, sku(params.produtoPresencial)],
      ["Produto remoto", params.produtoRemoto, sku(params.produtoRemoto)],
      ["Encargos %", c(params.encargosPerc, "perc"), ""],
      ["Benefícios mensais", c(params.beneficiosPadrao, "moeda"), ""],
      ["Indiretos %", c(params.indiretosPerc, "perc"), "Incidem sobre salário + encargos + benefícios"],
      ["Horas mensais — integral", c(params.horasIntegral, "num"), ""],
      ["Horas mensais — meio período", c(params.horasMeioPeriodo, "num"), ""],
      ["Benefícios proporcionais ao regime", simNao(params.beneficiosProporcionais), ""],
      ["Retenção %", c(g.retencaoPerc, "perc"), "Retenção + INSS, quando ligado"],
      ["IR/CSLL %", c(g.irpjCsllPerc, "perc"), "Cadastro central"],
      ["Encargos financeiros %", c(g.encFinancPerc, "perc"), ""],
      ["Rentabilidade alvo %", c(g.rentabilidadeAlvoPerc, "perc"), ""],
      ["Piso de rentabilidade %", c(params.pisoRentabilidadePerc, "perc"), params.pisoRentabilidadePerc == null ? "Sem piso geral" : ""],
      ["Incremento bilíngue %", c(params.incrementoBilinguePerc, "perc"), "Não aplicado nas linhas desta planilha"],
      ["Comissão em uso", g.comissaoFixaPerc == null ? "Escala por rentabilidade" : c(g.comissaoFixaPerc, "perc"), g.comissaoFixaPerc == null ? "Tabela abaixo" : "Comissão fixa do BodyShop; a tabela abaixo é a escala central vigente"],
      ["", "", ""],
      ["Faixas de comissão vigentes", "Comissão %", ""],
      ...tiers.map((t): Celula[] => [formatRentLabel(t), c(t.comissao, "perc"), ""]),
    ],
  };

  return {
    nomeArquivo: `BodyShop_Cargos_Salarios_${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}.xlsx`,
    abas: [abaCargos, abaCusto, abaConteudo, abaParametros],
  };
}
