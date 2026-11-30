import { useMemo } from "react";
import { useTaxCodes } from "@/hooks/useTaxCodes";
import { useParametrosFinanceiros } from "@/hooks/useParametrosFinanceiros";
import { taxPorProdutoFactory } from "@/lib/pricing/taxRates";
import { comissaoFromRent } from "@/lib/comissaoRentabilidade";
import { parseComissao } from "@/lib/treinamento/calc";
import type { CascataPercs } from "@/lib/pricing/cascata";
import { comporPreco, custoFixoContrato, custoPorPosicao, dimensionarN1, resolveRegime } from "@/lib/serviceDesk/dimensionamento";
import { useSdState } from "./useSdState";
import { useCfgSd } from "./useSdFinanceiroCfg";
import { sdNum, useSdParams } from "@/hooks/useSdParams";
import { useSdPerfis, type SdPerfilRow } from "@/hooks/useSdPerfis";

/** Bloco de custo do dimensionamento. */
export interface BlocoCusto { id: string; label: string; custo: number }

/** Parâmetros de sistema resolvidos de sd_params + sd_perfis (padrão de N1/N2). Lança erro se faltar algo. */
export function resolverParamsSd(params: Record<string, unknown>, perfis: SdPerfilRow[]) {
  const n = (k: string) => sdNum(params, k);
  const sal = (papel: string) => {
    const p = perfis.find((x) => x.papel === papel && x.padrao && x.ativo);
    if (!p) throw new Error(`Perfil padrão de ${papel} não cadastrado no Smart Service Desk.`);
    return p.salario_base;
  };
  const grupoPos = (g: string) => ({ encargos: n(`${g}.encargos`), beneficios: n(`${g}.beneficios`), gestaoSupervisao: n(`${g}.gestaoSupervisao`), equipamentos: n(`${g}.equipamentos`) });
  return {
    diasUteis: n("operacao.diasUteis"), horasTurno: n("operacao.horasTurno"), horasNoturnas: n("operacao.horasNoturnas"), diasCorridos: n("operacao.diasCorridos"),
    ocupacao: n("operacao.ocupacao"), ahtMinutos: n("operacao.ahtMinutos"), tmeAlvoSegundos: n("sla.tmeAlvoSegundos"),
    percPico: { Varejo: n("sla.picoVarejo"), Industria: n("sla.picoIndustria"), Servicos: n("sla.picoServicos") } as Record<string, number>,
    posN1: grupoPos("n1"), posN2: grupoPos("n2"),
    salarioN1: sal("N1"), salarioN2: sal("N2"), adicionalNoturno: n("n1.adicionalNoturno"), fatorPenalizacao: n("operacao.fatorPenalizacaoSemidedicado"),
    horasGestao: n("contrato.horasGestao"), horasRelatorio: n("contrato.horasRelatorio"), licencaItsm: n("contrato.licencaItsm"), pisoComercial: n("contrato.pisoComercial"),
    sigmaSemProdutoFiscal: n("financeiro.sigmaSemProdutoFiscal"),
  };
}

/** Resultado do Smart Service Desk pelo motor puro de lib/serviceDesk. */
export function useSdResultado() {
  const { gates, config } = useSdState();
  const tax = useTaxCodes();
  const central = useParametrosFinanceiros();
  const { cfg } = useCfgSd();
  const sp = useSdParams();
  const sf = useSdPerfis();
  return useMemo(() => {
    const vazio = (erro: string | null) => ({ custoTotal: 0, precoVenda: 0, margem: config.rentabilidadePerc, blocos: [] as BlocoCusto[], erro });
    if (sp.loading || sf.loading) return vazio(null);
    let P: ReturnType<typeof resolverParamsSd>;
    try { P = resolverParamsSd(sp.params, sf.perfis); } catch (e) { return vazio((e as Error).message); }
    const pos = (salarioBase: number, adicionalNoturno: number, g: "posN1" | "posN2") => custoPorPosicao({ salarioBase, adicionalNoturno, ...P[g] });
    const regime = resolveRegime(gates.modalidade, gates.itsm);
    const n1 = dimensionarN1({
      ...P, regime, janela: gates.janela, volDiurno: gates.volumeDiurno, volNoturno: gates.volumeNoturno,
      percPico: P.percPico[gates.tipoOperacao] ?? P.percPico.Servicos,
      custoPosicao8x5: pos(P.salarioN1, 0, "posN1"), custoPosicao12x36: pos(P.salarioN1, P.adicionalNoturno, "posN1"),
    });
    const fixo = custoFixoContrato({ custoPosicaoN2: pos(P.salarioN2, 0, "posN2"), diasUteis: P.diasUteis, horasTurno: P.horasTurno, horasGestao: P.horasGestao, horasRelatorio: P.horasRelatorio, licencaItsm: P.licencaItsm });
    const hoje = new Date().toISOString().slice(0, 10);
    const t = cfg.produtoPadrao ? taxPorProdutoFactory(config.municipio, hoje, tax.codes, tax.rates)(cfg.produtoPadrao) : null;
    const percs: CascataPercs = t
      ? { pis: t.pisPerc, cofins: t.cofinsPerc, iss: t.issPerc, comissao: parseComissao(cfg.comissaoRegra) ?? comissaoFromRent(config.rentabilidadePerc, central.comissaoTiers),
          irpjCsll: central.irpjCsllPerc, encFinanc: config.encFinancPerc, lucro: config.rentabilidadePerc }
      : { pis: 0, cofins: 0, iss: 0, comissao: 0, irpjCsll: 0, encFinanc: 0, lucro: P.sigmaSemProdutoFiscal };
    const c = comporPreco({ custoN1: n1.custoN1, custoN2Rateio: 0, rotinasAvancado: 0, custoSites: 0, custoEndpoint: 0, custoVisitas: 0, custoFixoContrato: fixo, percs, pisoComercial: P.pisoComercial });
    const blocos: BlocoCusto[] = [
      { id: "n1", label: `Equipe N1 (${regime})`, custo: n1.custoN1 },
      { id: "fixo", label: "Custo fixo de contrato", custo: fixo },
    ];
    return { custoTotal: c.custoTotal, precoVenda: c.preco, margem: config.rentabilidadePerc, blocos, erro: null as string | null };
  }, [gates, config, tax.codes, tax.rates, central.comissaoTiers, central.irpjCsllPerc, cfg, sp.loading, sp.params, sf.loading, sf.perfis]);
}
