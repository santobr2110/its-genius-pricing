import { useMemo } from "react";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { useParametrosFinanceiros } from "@/hooks/useParametrosFinanceiros";
import { taxPorProdutoFactory } from "@/lib/pricing/taxRates";
import { comissaoFromRent } from "@/lib/comissaoRentabilidade";
import { parseComissao } from "@/lib/treinamento/calc";
import type { CascataPercs } from "@/lib/pricing/cascata";
import { calcularSd, type BlocoCusto, type ResultadoCalculoSd } from "@/lib/serviceDesk/calculo";
import type { SnapshotSd } from "@/lib/serviceDesk/snapshot";
import type { ResultadoSites } from "@/lib/serviceDesk/dimensionamento";
import { useSdState, type ConfigSd, type GatesSd, type SitePresencial } from "./useSdState";
import { useCfgSd } from "./useSdFinanceiroCfg";
import { useSdParamsCalculo } from "@/hooks/useSdParamsCalculo";

export type { BlocoCusto };
export { resolverParamsSd } from "@/lib/serviceDesk/calculo";
export type SnapshotSdApp = SnapshotSd<GatesSd, SitePresencial, ConfigSd>;
export type ModoSd = "vivo" | "congelado";

/**
 * Resultado do Smart Service Desk pelo motor puro de lib/serviceDesk.
 * Passe o state do chamador quando ele também edita, para cálculo e tela lerem a mesma instância.
 * modo "congelado" recalcula com tudo o que está no snapshot (entradas, parâmetros e cascata).
 */
export function useSdResultado(estado?: Pick<ReturnType<typeof useSdState>, "gates" | "sites" | "config"> & { atual?: { snapshot?: SnapshotSdApp } }, opts: { modo?: ModoSd } = {}) {
  const proprio = useSdState();
  const { gates: gatesBrutos, sites: sitesQuote, config } = estado ?? proprio;
  const snapshot = (estado?.atual ?? proprio.atual).snapshot ?? null;
  const modo: ModoSd = opts.modo === "congelado" && snapshot ? "congelado" : "vivo";
  const tax = useTaxCodes();
  const central = useParametrosFinanceiros();
  const { cfg } = useCfgSd();
  const sp = useSdParamsCalculo();
  return useMemo(() => {
    const base = { modo, snapshot, vivos: { params: sp.params, perfis: sp.perfis, rotinas: sp.rotinas } };
    const vazio = (erro: string | null) => ({ ...base, custoTotal: 0, precoVenda: 0, margem: config.rentabilidadePerc, blocos: [] as BlocoCusto[], erro, sites: null as ResultadoSites | null,
      rotinasExcluidas: [] as string[], madrugadaDescoberta: 0, calc: null as ResultadoCalculoSd | null, percs: null as CascataPercs | null });
    if (modo === "congelado" && snapshot) {
      try {
        const c = calcularSd({ gates: snapshot.gates, sites: snapshot.sites, params: snapshot.params, perfis: snapshot.perfis, rotinas: snapshot.rotinas, percs: snapshot.percs });
        return { ...base, custoTotal: c.custoTotal, precoVenda: c.precoVenda, margem: snapshot.config.rentabilidadePerc, blocos: c.blocos, erro: null as string | null,
          sites: c.sites as ResultadoSites | null, rotinasExcluidas: c.rotinasExcluidas, madrugadaDescoberta: c.madrugadaDescoberta, calc: c as ResultadoCalculoSd | null, percs: c.percs as CascataPercs | null };
      } catch (e) { return vazio((e as Error).message); }
    }
    if (sp.loading) return vazio(null);
    if (sp.erro) return vazio(sp.erro.message);
    const hoje = new Date().toISOString().slice(0, 10);
    const t = cfg.produtoPadrao ? taxPorProdutoFactory(config.municipio, hoje, tax.codes, tax.rates)(cfg.produtoPadrao) : null;
    const percs: CascataPercs | null = t
      ? { pis: t.pisPerc, cofins: t.cofinsPerc, iss: t.issPerc, comissao: parseComissao(cfg.comissaoRegra) ?? comissaoFromRent(config.rentabilidadePerc, central.comissaoTiers),
          irpjCsll: central.irpjCsllPerc, encFinanc: config.encFinancPerc, lucro: config.rentabilidadePerc }
      : null;
    try {
      const c = calcularSd({ gates: gatesBrutos, sites: sitesQuote, params: sp.params, perfis: sp.perfis, rotinas: sp.rotinas, percs });
      return { ...base, custoTotal: c.custoTotal, precoVenda: c.precoVenda, margem: config.rentabilidadePerc, blocos: c.blocos, erro: null as string | null,
        sites: c.sites as ResultadoSites | null, rotinasExcluidas: c.rotinasExcluidas, madrugadaDescoberta: c.madrugadaDescoberta, calc: c as ResultadoCalculoSd | null, percs: c.percs as CascataPercs | null };
    } catch (e) { return vazio((e as Error).message); }
  }, [modo, snapshot, gatesBrutos, sitesQuote, config, tax.codes, tax.rates, central.comissaoTiers, central.irpjCsllPerc, cfg, sp]);
}
