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

/** Bloco de custo do dimensionamento. */
export interface BlocoCusto { id: string; label: string; custo: number }

// PROVISÓRIO — sai na SD3, quando os parâmetros ganham tela própria. Valores da planilha validada (Prompt SD2 §3).
const PARAMS_PROVISORIOS = {
  diasUteis: 22, horasTurno: 8, horasNoturnas: 8, diasCorridos: 30, ocupacao: 0.75, ahtMinutos: 15, tmeAlvoSegundos: 40,
  percPico: { Varejo: 0.4, Industria: 0.35, Servicos: 0.25 },
  posicao: { encargos: 0.66, beneficios: 1381.52, gestaoSupervisao: 0.05, equipamentos: 350 },
  salarioN1: 2500, salarioN2: 3221.73, adicionalNoturno: 0.4, fatorPenalizacao: 1.3,
  horasGestao: 8, horasRelatorio: 6, licencaItsm: 200, pisoComercial: 0,
  /** Σ equivalente ao divisor 0,5673 (ROI 20%), usado enquanto não há produto fiscal escolhido em Impostos & Markup. */
  sigmaSemProdutoFiscal: 43.27,
};

/** Resultado do Smart Service Desk pelo motor puro de lib/serviceDesk. */
export function useSdResultado() {
  const { gates, config } = useSdState();
  const tax = useTaxCodes();
  const central = useParametrosFinanceiros();
  const { cfg } = useCfgSd();
  return useMemo(() => {
    const P = PARAMS_PROVISORIOS;
    const pos = (salarioBase: number, adicionalNoturno: number) => custoPorPosicao({ salarioBase, adicionalNoturno, ...P.posicao });
    const regime = resolveRegime(gates.modalidade, gates.itsm);
    const n1 = dimensionarN1({
      ...P, regime, janela: gates.janela, volDiurno: gates.volumeDiurno, volNoturno: gates.volumeNoturno,
      percPico: P.percPico[gates.tipoOperacao] ?? P.percPico.Servicos,
      custoPosicao8x5: pos(P.salarioN1, 0), custoPosicao12x36: pos(P.salarioN1, P.adicionalNoturno),
    });
    const fixo = custoFixoContrato({ custoPosicaoN2: pos(P.salarioN2, 0), diasUteis: P.diasUteis, horasTurno: P.horasTurno, horasGestao: P.horasGestao, horasRelatorio: P.horasRelatorio, licencaItsm: P.licencaItsm });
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
    return { custoTotal: c.custoTotal, precoVenda: c.preco, margem: config.rentabilidadePerc, blocos };
  }, [gates, config, tax.codes, tax.rates, central.comissaoTiers, central.irpjCsllPerc, cfg]);
}
