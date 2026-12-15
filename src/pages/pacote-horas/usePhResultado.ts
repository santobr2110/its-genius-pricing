import { useMemo } from "react";
import { usePhCadastro } from "@/hooks/usePhCadastro";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { useParametrosFinanceiros } from "@/hooks/useParametrosFinanceiros";
import { descritivoSkuFactory, taxPorProdutoFactory } from "@/lib/pricing/taxRates";
import { paramsFromRows } from "@/lib/pacoteHoras/calc";
import {
  computeCarrinhoPh, diferencasParametrosPh, entradasDoSnapshot, globaisDoSnapshot, mesmasEntradasPh, montarEntradas, pctGpDaCotacao, type GlobaisPh,
} from "@/lib/pacoteHoras/carrinho";
import { usePhState } from "./usePhState";

/** Resultado da cotação aberta: snapshot intacto → valores congelados; senão cadastro vivo. */
export function usePhResultado() {
  const cad = usePhCadastro();
  const tax = useTaxCodes();
  const st = usePhState();
  const central = useParametrosFinanceiros();
  const params = useMemo(() => paramsFromRows(cad.params), [cad.params]);
  const hoje = new Date().toISOString().slice(0, 10);
  const rentabilidadeCotacao = st.config.rentabilidadePerc ?? params.rentabilidadePadraoPerc;
  const pctGp = pctGpDaCotacao(st.config, params);
  const globaisVivos: GlobaisPh = useMemo(() => ({
    comissaoFixaPerc: params.comissaoFixaPerc, retencaoPerc: params.retencaoPerc, irpjCsllPerc: central.irpjCsllPerc, irpjCsllConvencao: params.irpjCsllConvencao,
    encFinancPerc: st.config.encFinancPerc ?? params.encFinancPerc, descontoTotalPerc: st.config.descontoTotalPerc || 0, campanha: null, pisoPerc: params.rentabilidadePisoPerc,
  }), [params, central.irpjCsllPerc, st.config]);
  const entradasVivas = useMemo(() => montarEntradas(st.config.modalidade, st.linhas, st.atividades, cad.niveis, cad.tecnologias, params, pctGp, rentabilidadeCotacao,
    taxPorProdutoFactory(st.config.municipio, hoje, tax.codes, tax.rates), descritivoSkuFactory(tax.codes)), [st.config.modalidade, st.config.municipio, st.linhas, st.atividades, cad.niveis, cad.tecnologias, params, pctGp, rentabilidadeCotacao, hoje, tax.codes, tax.rates]);
  const vivo = useMemo(() => computeCarrinhoPh(entradasVivas, globaisVivos, central.comissaoTiers), [entradasVivas, globaisVivos, central.comissaoTiers]);
  const congeladoIntacto = !!st.snapshot && mesmasEntradasPh(st.snapshot, st.config.modalidade, st.linhas, st.atividades, st.config, rentabilidadeCotacao, pctGp);
  const congelado = useMemo(() => (st.snapshot ? computeCarrinhoPh(entradasDoSnapshot(st.snapshot), globaisDoSnapshot(st.snapshot), st.snapshot.comissaoTiers) : null), [st.snapshot]);
  const diffs = useMemo(() => (st.snapshot ? diferencasParametrosPh(st.snapshot, entradasVivas, globaisVivos, central.comissaoTiers) : []), [st.snapshot, entradasVivas, globaisVivos, central.comissaoTiers]);
  const res = congeladoIntacto && congelado ? congelado : vivo;
  const municipios = useMemo(() => {
    const ids = tax.codes.filter((c) => c.codigo === params.produtoPadrao).map((c) => c.id);
    return Array.from(new Set(tax.rates.filter((r) => ids.includes(r.tax_product_code_id)).map((r) => r.municipio))).sort();
  }, [tax.codes, tax.rates, params.produtoPadrao]);
  return { cad, st, params, res, vivo, congelado, congeladoIntacto, diffs, entradasVivas, globaisVivos, rentabilidadeCotacao, pctGp, municipios,
    tiersVivos: central.comissaoTiers, loading: cad.loading || tax.loading || central.loading };
}
