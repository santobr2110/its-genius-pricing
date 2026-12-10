import { useMemo } from "react";
import { useBkpCadastro } from "@/hooks/useBkpCadastro";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { useITOVinculos } from "@/hooks/useITOFiscal";
import { useParametrosFinanceiros } from "@/hooks/useParametrosFinanceiros";
import { resolveTaxRates } from "@/lib/pricing/taxRates";
import type { CascataPercs } from "@/lib/pricing/cascata";
import { calcularBackup, paramsFromRows, parcelasProvisorias, type BkpParams } from "@/lib/backup/calc";
import { useBkpState } from "./useBkpState";

/** Composição fiscal do Smart ITO usada quando o parâmetro produto_padrao está vazio. */
export const COMPOSICAO_FISCAL_PADRAO = "Flow.M1";

/** Resultado vivo da cotação aberta no configurador do Smart Flow · Gestão de Backup. */
export function useBkpResultado() {
  const cad = useBkpCadastro();
  const tax = useTaxCodes();
  const vinc = useITOVinculos();
  const central = useParametrosFinanceiros();
  const st = useBkpState();
  const hoje = new Date().toISOString().slice(0, 10);

  const lido = useMemo((): { params: BkpParams | null; erro: string | null } => {
    if (cad.loading || cad.error) return { params: null, erro: cad.error };
    try { return { params: paramsFromRows(cad.params), erro: null }; } catch (e) { return { params: null, erro: (e as Error).message }; }
  }, [cad.loading, cad.error, cad.params]);
  const params = lido.params;

  const codigo = params ? (params.produtoPadrao || vinc.vinculos[COMPOSICAO_FISCAL_PADRAO] || "") : "";
  const municipio = st.config.municipio ?? params?.municipioPadrao ?? "";
  const produto = tax.codes.find((c) => c.codigo === codigo && c.ativo) ?? null;
  const fiscal = useMemo(() => (codigo && municipio ? resolveTaxRates(codigo, municipio, hoje, tax.codes, tax.rates) : null), [codigo, municipio, hoje, tax.codes, tax.rates]);
  const municipios = useMemo(
    () => (produto ? Array.from(new Set(tax.rates.filter((r) => r.tax_product_code_id === produto.id).map((r) => r.municipio))).sort() : []),
    [produto, tax.rates],
  );

  // IR/CSLL: percentual central da Administração, como nas demais calculadoras (decisão de 10/12/2026).
  const percs: CascataPercs | null = useMemo(() => (params && fiscal ? {
    pis: fiscal.pisPerc, cofins: fiscal.cofinsPerc, iss: fiscal.issPerc, comissao: params.comissaoPerc,
    irpjCsll: central.irpjCsllPerc, encFinanc: params.encFinancPerc, lucro: params.rentabilidadePadraoPerc,
  } : null), [params, fiscal, central.irpjCsllPerc]);

  const res = useMemo(() => (params && percs ? calcularBackup(st.entrada, params, cad.rotinas, percs) : null), [params, percs, st.entrada, cad.rotinas]);
  const provisorio = useMemo(() => parcelasProvisorias(cad.params, cad.rotinas), [cad.params, cad.rotinas]);

  const loading = cad.loading || tax.loading || vinc.loading || central.loading;
  const erroFiscal = !loading && params && !fiscal
    ? (codigo ? `Não há alíquotas vigentes do produto fiscal ${codigo} para ${municipio}.` : "Nenhum produto fiscal definido para o Smart Flow · Gestão de Backup.")
    : null;
  return { cad, st, params, erroParams: lido.erro, codigo, produto, municipio, municipios, fiscal, percs, res, provisorio, loading, erroFiscal };
}
