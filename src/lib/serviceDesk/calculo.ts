import type { CascataPercs } from "@/lib/pricing/cascata";
import { capacidadesPosto24x7, comporPreco, custoFixoContrato, custoPoolN2, custoPorPosicao, custoPorVisita, dimensionarN1, dimensionarSites, normalizarGatesSd, resolveRegime, type JanelaSd, type ResultadoN1, type ResultadoSites, type RegimeCusto } from "./dimensionamento";
import { demandaRotinas, type RotinaCatalogo } from "./rotinas";
import { custoEndpoint, validarFaixasEndpoint, type FaixaEndpoint } from "./endpoint";

// Cálculo puro do Smart Service Desk: recebe parâmetros já lidos (vivos da RPC ou do snapshot congelado).

export interface PerfilSdCalc { papel: string; salario_base: number; padrao?: boolean; ativo?: boolean }
export interface GatesCalcSd {
  modalidade: string; itsm: string; janela: string; volumeDiurno: number; volumeNoturno: number; percEscalonamentoN2: number;
  rotinasAtivo: boolean; presencialAtivo: boolean; volumeEndpoints: number; tipoOperacao: string; visitasMes: number; exclusividade: string;
}
export interface SiteCalcSd { nome: string; volumeDiurno: number; volumeNoturno: number }
export interface BlocoCusto { id: string; label: string; custo: number }

export function sdNum(params: Record<string, unknown>, key: string): number {
  const v = params[key];
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Parâmetro do Smart Service Desk ausente ou inválido: ${key}`);
  return v;
}
function bool(params: Record<string, unknown>, key: string): boolean {
  const v = params[key];
  if (typeof v !== "boolean") throw new Error(`Parâmetro do Smart Service Desk ausente ou inválido: ${key}`);
  return v;
}
function faixasEndpoint(v: unknown): FaixaEndpoint[] {
  if (!Array.isArray(v)) throw new Error("Parâmetro do Smart Service Desk ausente ou inválido: endpoint.faixas");
  const f = v as FaixaEndpoint[];
  const erros = validarFaixasEndpoint(f);
  if (erros.length) throw new Error(`Faixas de endpoint inválidas: ${erros[0]}`);
  return f;
}

/** Parâmetros de sistema resolvidos de sd_params + sd_perfis (padrão de cada papel). Lança erro se faltar algo. */
export function resolverParamsSd(params: Record<string, unknown>, perfis: PerfilSdCalc[]) {
  const n = (k: string) => sdNum(params, k);
  const sal = (papel: string) => {
    const p = perfis.find((x) => x.papel === papel && x.padrao !== false && x.ativo !== false);
    if (!p) throw new Error(`Perfil padrão de ${papel} não cadastrado no Smart Service Desk.`);
    return p.salario_base;
  };
  const grupoPos = (g: string) => ({ encargos: n(`${g}.encargos`), beneficios: n(`${g}.beneficios`), gestaoSupervisao: n(`${g}.gestaoSupervisao`), equipamentos: n(`${g}.equipamentos`) });
  return {
    diasUteis: n("operacao.diasUteis"), horasTurno: n("operacao.horasTurno"), horasNoturnas: n("operacao.horasNoturnas"), diasCorridos: n("operacao.diasCorridos"),
    ocupacao: n("operacao.ocupacao"), ahtMinutos: n("operacao.ahtMinutos"), tmeAlvoSegundos: n("sla.tmeAlvoSegundos"),
    percPico: { Varejo: n("sla.picoVarejo"), Industria: n("sla.picoIndustria"), Servicos: n("sla.picoServicos") } as Record<string, number>,
    posN1: grupoPos("n1"), posN2: grupoPos("n2"), posCampo: grupoPos("campo"), capacidadeN2: n("n2.capacidadeChamadosMes"),
    salarioCampo: sal("Campo"), adicionalNoturnoCampo: n("campo.adicionalNoturno"), capacidadeCampo: n("campo.capacidadeChamadosMes"), visitaTranslado: n("campo.visitaTransladoRS"), visitaDuracaoHoras: n("campo.visitaDuracaoHoras"),
    faixas: faixasEndpoint(params["endpoint.faixas"]), pisoEndpoint: n("endpoint.pisoMensal"), fieldExigeSite: bool(params, "rotinas.fieldExigeSitePresencial"),
    salarioN1: sal("N1"), salarioN2: sal("N2"), adicionalNoturno: n("n1.adicionalNoturno"), fatorPenalizacao: n("operacao.fatorPenalizacaoSemidedicado"),
    horasGestao: n("contrato.horasGestao"), horasRelatorio: n("contrato.horasRelatorio"), licencaItsm: n("contrato.licencaItsm"), pisoComercial: n("contrato.pisoComercial"),
    sigmaSemProdutoFiscal: n("financeiro.sigmaSemProdutoFiscal"),
  };
}

/** Cascata usada quando não há produto fiscal: só o Σ provisório. */
export const percsSemProdutoFiscal = (sigma: number): CascataPercs => ({ pis: 0, cofins: 0, iss: 0, comissao: 0, irpjCsll: 0, encFinanc: 0, lucro: sigma });

export interface EntradaCalculoSd {
  gates: GatesCalcSd; sites: SiteCalcSd[]; params: Record<string, unknown>; perfis: PerfilSdCalc[]; rotinas: RotinaCatalogo[];
  /** null = sem produto fiscal (usa financeiro.sigmaSemProdutoFiscal). */
  percs: CascataPercs | null;
}
export interface ResultadoCalculoSd {
  custoTotal: number; precoVenda: number; blocos: BlocoCusto[]; percs: CascataPercs; regime: RegimeCusto;
  n1: ResultadoN1; pisoErlangAplicado: boolean; sites: ResultadoSites; rotinasExcluidas: string[]; madrugadaDescoberta: number;
}

/** Recebe os gates BRUTOS e normaliza aqui; lança erro se faltar parâmetro. */
export function calcularSd(e: EntradaCalculoSd): ResultadoCalculoSd {
  const gates = normalizarGatesSd(e.gates);
  const sitesQuote = e.sites;
  const P = resolverParamsSd(e.params, e.perfis);
  const pos = (salarioBase: number, adicionalNoturno: number, g: "posN1" | "posN2" | "posCampo") => custoPorPosicao({ salarioBase, adicionalNoturno, ...P[g] });
  const regime = resolveRegime(gates.modalidade, gates.itsm, gates.exclusividade);
  const n1 = dimensionarN1({
    ...P, regime, janela: gates.janela as JanelaSd, volDiurno: gates.volumeDiurno, volNoturno: gates.volumeNoturno,
    percPico: P.percPico[gates.tipoOperacao] ?? P.percPico.Servicos,
    custoPosicao8x5: pos(P.salarioN1, 0, "posN1"), custoPosicao12x36: pos(P.salarioN1, P.adicionalNoturno, "posN1"),
  });
  const custoPosN2 = pos(P.salarioN2, 0, "posN2");
  const custoPorChamadoN2 = custoPosN2 / P.capacidadeN2;
  const rot = demandaRotinas(e.rotinas, { rotinasAtivo: gates.rotinasAtivo, sitePresencialAtivo: gates.presencialAtivo, fieldExigeSite: P.fieldExigeSite });
  const st = dimensionarSites({
    presencialAtivo: gates.presencialAtivo, janela: gates.janela as JanelaSd, sites: sitesQuote, capacidadeCampoMes: P.capacidadeCampo,
    diasUteis: P.diasUteis, horasTurno: P.horasTurno, horasNoturnas: P.horasNoturnas, diasCorridos: P.diasCorridos,
    custoCampo8x5: pos(P.salarioCampo, 0, "posCampo"), custoCampo12x36: pos(P.salarioCampo, P.adicionalNoturnoCampo, "posCampo"),
  });
  const rotinasExcluidas = P.fieldExigeSite && !gates.presencialAtivo && gates.rotinasAtivo
    ? e.rotinas.filter((r) => r.ativa && !r.automatizada && r.execucao === "field").map((r) => r.nome) : [];
  // Escalonamento incide sobre o volume inteiro (diurno + noturno) remoto mais o volume dos sites.
  const volumeSites = gates.presencialAtivo ? sitesQuote.reduce((a, s) => a + s.volumeDiurno + s.volumeNoturno, 0) : 0;
  const poolN2 = custoPoolN2({ volumeTotal: gates.volumeDiurno + gates.volumeNoturno + volumeSites, percEscalonamento: gates.percEscalonamentoN2, rotinasBaseChamadosEquiv: rot.base, custoPorChamadoN2 });
  const avancado = rot.avancado * custoPorChamadoN2;
  const endpoint = custoEndpoint(gates.volumeEndpoints, P.faixas, P.pisoEndpoint);
  const visitas = gates.visitasMes * custoPorVisita({ custoPosicaoPresencial8x5: pos(P.salarioCampo, 0, "posCampo"), diasUteis: P.diasUteis, horasTurno: P.horasTurno, duracaoHoras: P.visitaDuracaoHoras, translado: P.visitaTranslado });
  const fixo = custoFixoContrato({ custoPosicaoN2: custoPosN2, diasUteis: P.diasUteis, horasTurno: P.horasTurno, horasGestao: P.horasGestao, horasRelatorio: P.horasRelatorio, licencaItsm: P.licencaItsm });
  const volNoturnoTotal = gates.volumeNoturno + (gates.presencialAtivo ? st.volumeNoturnoTotal : 0);
  const madrugadaDescoberta = gates.janela === "Comercial" && volNoturnoTotal > 0 ? volNoturnoTotal : 0;
  const percs = e.percs ?? percsSemProdutoFiscal(P.sigmaSemProdutoFiscal);
  const c = comporPreco({ custoN1: n1.custoN1, custoN2Rateio: poolN2.custo, rotinasAvancado: avancado, custoSites: st.custoSites, custoEndpoint: endpoint, custoVisitas: visitas, custoFixoContrato: fixo, percs, pisoComercial: P.pisoComercial });
  const blocos: BlocoCusto[] = [
    { id: "n1", label: `Equipe N1 (${regime})`, custo: n1.custoN1 },
    { id: "sitesDiurno", label: `Sites presenciais 8x5 (${st.sites.filter((x) => x.fte > 0).length} site(s))`, custo: st.custoDiurno },
    { id: "sitesNoturno", label: `Pool noturno compartilhado (${st.postosNoturnos} posto(s) 12x36)`, custo: st.custoNoturnoCompartilhado },
    { id: "n2", label: "Escalonamento N2 e rotinas Base", custo: poolN2.custo },
    { id: "avancado", label: "Rotinas preventivas — pacote Avançado", custo: avancado },
    { id: "endpoint", label: "Ferramenta de endpoint", custo: endpoint },
    { id: "visitas", label: "Visitas presenciais agendadas", custo: visitas },
    { id: "fixo", label: "Custo fixo de contrato", custo: fixo },
  ].filter((b) => b.custo !== 0);
  // Piso do Erlang só existe fora do Pool: aplicado quando o cobrado supera o que o volume pede.
  let pisoErlangAplicado = false;
  if (regime !== "Pool" && gates.volumeDiurno + gates.volumeNoturno > 0) {
    if (gates.janela === "24x7") {
      const cp = capacidadesPosto24x7({ capacidadeMensalFTE: n1.capacidadeMensalFTE, diasUteis: P.diasUteis, horasTurno: P.horasTurno, horasNoturnas: P.horasNoturnas, diasCorridos: P.diasCorridos });
      const fracVol = gates.volumeNoturno / cp.capacidadeNoturna;
      const refVol = Math.max(0, gates.volumeDiurno - n1.fracaoPosto * cp.capacidadeDiurna) / n1.capacidadeMensalFTE;
      pisoErlangAplicado = n1.fracaoPosto > fracVol + 1e-9 || n1.reforco > refVol + 1e-9;
    } else pisoErlangAplicado = n1.fteCobrado > n1.fteVolume + 1e-9;
  }
  return { custoTotal: c.custoTotal, precoVenda: c.preco, blocos, percs, regime, n1, pisoErlangAplicado, sites: st, rotinasExcluidas, madrugadaDescoberta };
}
