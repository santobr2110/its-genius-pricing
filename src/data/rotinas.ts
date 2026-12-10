import { FREQ_TO_EXECUCOES_MES } from "@/data/frequencias";
export type Oferta =
  | "Monitor"
  | "Flow"
  | "Operation"
  | "Performance"
  | "Enterprise";

/** Ordem oficial das ofertas para exibição em selects/tabs. */
export const OFERTAS_ALL: Oferta[] = [
  "Monitor",
  "Flow",
  "Operation",
  "Performance",
  "Enterprise",
];

/** Rótulo de exibição da oferta. */
export const OFERTA_LABELS: Record<Oferta, string> = {
  Monitor: "Monitor",
  Flow: "Flow",
  Operation: "Operation",
  Performance: "Performance",
  Enterprise: "Enterprise",
};

/** Verifica se uma rotina se aplica a uma oferta-alvo. */
export function rotinaAplicaA(r: { oferta: Oferta }, alvo: Oferta): boolean {
  return r.oferta === alvo;
}
export type Complexidade = "Padrão" | "Complexo";
export const COMPLEXIDADES: Complexidade[] = ["Padrão", "Complexo"];
export type Frequencia =
  | "Semanal"
  | "Quinzenal"
  | "Mensal"
  | "Bimestral"
  | "Trimestral"
  | "Semestral"
  | "Anual";

export const FREQUENCIAS: Frequencia[] = [
  "Semanal",
  "Quinzenal",
  "Mensal",
  "Bimestral",
  "Trimestral",
  "Semestral",
  "Anual",
];

export const FREQ_TO_CHAMADOS: Record<Frequencia, number> = FREQ_TO_EXECUCOES_MES;

export const CAC_FACTOR = 0.2;

export type AtivoTipo =
  | "Ambiente"
  | "Servidor"
  | "Ativo de Rede"
  | "Banco de Dados"
  | "Firewall"
  | "Cloud";

export const ATIVO_TIPOS: AtivoTipo[] = [
  "Ambiente",
  "Servidor",
  "Ativo de Rede",
  "Banco de Dados",
  "Firewall",
  "Cloud",
];

export type Abrangencia = "Ambiente" | "Individual";

export const ABRANGENCIAS: Abrangencia[] = ["Ambiente", "Individual"];

export interface InventarioCounts {
  qtdServidores: number;
  qtdAtivosRede: number;
  qtdBancosDados: number;
  qtdSistemas: number; // Firewall
  /** Ambientes de nuvem pública sob gestão; ausente = 0. */
  qtdAmbientesCloud?: number;
  /** Escopo Essencial ativo na cotação: só rotinas `essencial` entram. */
  escopoEssencial?: boolean;
  /** Cotação em ambiente fornecido pela Selbetti. */
  ambienteSelbetti?: boolean;
}

export type ComplexFlagKey =
  | "complexVirtualizacaoCluster"
  | "complexBancoDadosHA"
  | "complexFirewallHA"
  | "complexMultiSites"
  | "complexSiteBackup"
  | "complexHibridoCloudOnPrem"
  | "complexOperacao24x7"
  | "complexErpMercado";

export const COMPLEX_FLAG_LABELS: Record<ComplexFlagKey, string> = {
  complexVirtualizacaoCluster: "Virtualização Clusterizada",
  complexBancoDadosHA: "Banco de Dados em HA",
  complexFirewallHA: "Firewall em HA ou WAF",
  complexMultiSites: "Multi-sites",
  complexSiteBackup: "Site Backup",
  complexHibridoCloudOnPrem: "Ambiente Híbrido Cloud/On-Premises",
  complexOperacao24x7: "Operação 24x7",
  complexErpMercado: "Totvs Protheus",
};

export const COMPLEX_FLAG_KEYS = Object.keys(COMPLEX_FLAG_LABELS) as ComplexFlagKey[];

export type ComplexFlags = Record<ComplexFlagKey, boolean>;

/**
 * Multiplicador da rotina:
 * - Performance "Complexo" com `complexFlag`: 1 se a flag estiver ativa, 0 caso contrário.
 * - Se o ativo vinculado tem contagem 0 no inventário, a rotina sai da oferta (0).
 * - Abrangência "Ambiente": 1 execução (unitária).
 * - Abrangência "Individual": multiplicador = quantidade do ativo vinculado.
 */
export function rotinaMultiplicador(
  r: Rotina,
  inv: InventarioCounts,
  complex: ComplexFlags,
): number {
  // Escopo: só remove rotinas, nunca força a entrada.
  if (r.somenteAmbienteSelbetti && !inv.ambienteSelbetti) return 0;
  if (inv.escopoEssencial && !r.essencial) return 0;
  if (r.oferta === "Performance" && r.complexidade === "Complexo" && r.complexFlag) {
    return complex[r.complexFlag] ? 1 : 0;
  }
  // Quantidade do inventário vinculado à rotina. Para rotinas sem ativo
  // específico ("Ambiente"), considera-se o inventário total como gating.
  const qtdAtivo =
    r.ativo === "Ambiente"
      ? inv.qtdServidores +
        inv.qtdAtivosRede +
        inv.qtdBancosDados +
        inv.qtdSistemas +
        (inv.qtdAmbientesCloud ?? 0)
      : inventarioMultiplicador(r.ativo, inv);
  if (qtdAtivo === 0) return 0;
  // Abrangência "Ambiente": 1 execução por rotina (independente da quantidade).
  // Abrangência "Individual": multiplica pela quantidade de itens vinculados.
  return r.abrangencia === "Ambiente" ? 1 : qtdAtivo;
}

export function inventarioMultiplicador(
  ativo: AtivoTipo | undefined,
  inv: InventarioCounts,
): number {
  switch (ativo) {
    case "Ambiente":
      return 1;
    case "Servidor":
      return inv.qtdServidores;
    case "Ativo de Rede":
      return inv.qtdAtivosRede;
    case "Banco de Dados":
      return inv.qtdBancosDados;
    case "Firewall":
      return inv.qtdSistemas;
    case "Cloud":
      return inv.qtdAmbientesCloud ?? 0;
    default:
      return 1;
  }
}

function ativoFromUnidade(unidade: string): AtivoTipo {
  const u = unidade.toLowerCase();
  if (u.includes("banco")) return "Banco de Dados";
  if (u.includes("firewall")) return "Firewall";
  if (u.includes("ativo de rede")) return "Ativo de Rede";
  if (u.includes("servidor")) return "Servidor";
  return "Ambiente";
}

export interface Rotina {
  id: string;
  grupo: string;
  rotina: string;
  oferta: Oferta;
  unidade: string;
  ativo: AtivoTipo;
  /** Escopo da rotina: "Ambiente" (aplica-se ao ambiente inteiro, 1 execução)
   *  ou "Individual" (aplica-se a cada item do inventário vinculado). */
  abrangencia: Abrangencia;
  automacao: boolean;
  frequencia: Frequencia;
  chamadosMes: number;
  cac: number;
  /** Apenas relevante para oferta Performance. Default "Padrão". */
  complexidade?: Complexidade;
  /** Apenas relevante para Performance + Complexo: vincula a rotina a uma
   *  flag de complexidade do inventário do cliente (1 execução quando ativa). */
  complexFlag?: ComplexFlagKey;
  /** Horas previstas por execução. Pode ser informada em qualquer rotina.
   *  Quando definida (> 0), a rotina passa a ser atendida por N3:
   *  custo = demanda * horas * valor/hora N3 * fatorAutomação, e as horas
   *  são descontadas do pool N3 contratado — exceto para rotinas marcadas
   *  como `gerencial`, que são cobradas em separado sem consumir o pool. */
  horasExecucao?: number;
  /** Quando true, a rotina é uma "Gerencial Selbetti": cobrada à parte na
   *  oferta vinculada (`oferta`) e NÃO desconta horas N3 contratadas. */
  gerencial?: boolean;
  /** Faz parte do escopo Essencial (ausente = false). */
  essencial?: boolean;
  /** Só é cobrada quando a cotação tem `ambienteSelbetti` (ausente = false). */
  somenteAmbienteSelbetti?: boolean;
}

/**
 * Normaliza rotinas legadas (gravadas com `oferta: "Todos"` antes do
 * remodelamento das Gerenciais Selbetti) para o novo formato:
 * `{ oferta: "Operation", gerencial: true }`.
 */
export function normalizeLegacyRotina<T extends { oferta: string; gerencial?: boolean }>(r: T): T {
  if ((r.oferta as string) === "Todos") {
    return { ...r, oferta: "Operation" as unknown as T["oferta"], gerencial: true };
  }
  return r;
}

const r = (
  id: string,
  grupo: string,
  rotina: string,
  oferta: Oferta,
  unidade: string,
  automacao: boolean,
  frequencia: Frequencia,
  complexidade: Complexidade = "Padrão",
): Rotina => {
  const chamadosMes = FREQ_TO_CHAMADOS[frequencia];
  const u = unidade.toLowerCase();
  const abrangencia: Abrangencia =
    u.includes("ambiente") ? "Ambiente" : "Individual";
  return {
    id,
    grupo,
    rotina,
    oferta,
    unidade,
    ativo: ativoFromUnidade(unidade),
    abrangencia,
    automacao,
    frequencia,
    chamadosMes,
    cac: +(chamadosMes * CAC_FACTOR).toFixed(4),
    complexidade,
  };
};

/**
 * Correção G: rotinas do grupo "Cloud" dependem do inventário de nuvem
 * (ativo "Cloud"); as de Performance deixam de depender da marca de ambiente
 * híbrido. Idempotente; devolve a mesma lista quando nada muda.
 */
export function ajustarRotinasCloud<T extends Partial<Rotina>>(lista: T[]): T[] {
  if (!Array.isArray(lista)) return lista;
  let mudou = false;
  const out = lista.map((r) => {
    if (!r || typeof r !== "object" || String(r.grupo ?? "").toLowerCase() !== "cloud") return r;
    const perf = r.oferta === "Performance";
    if (r.ativo === "Cloud" && (!perf || (r.complexidade === "Padrão" && !("complexFlag" in r)))) return r;
    mudou = true;
    const n: T = { ...r, ativo: "Cloud" };
    if (perf) {
      n.complexidade = "Padrão";
      delete (n as Partial<Rotina>).complexFlag;
    }
    return n;
  });
  return mudou ? out : lista;
}

/** Rotina do escopo Essencial. */
const ess = (x: Rotina): Rotina => ({ ...x, essencial: true });
/** Rotina do Essencial que só existe em ambiente fornecido pela Selbetti. */
const sel = (x: Rotina): Rotina => ({ ...x, essencial: true, somenteAmbienteSelbetti: true });

const ROTINAS_SEMENTE: Rotina[] = [
  r("aud-1", "Auditoria", "Auditoria Rotinas/CAC", "Operation", "Ambiente", false, "Quinzenal"),
  r("bkp-1", "Backup", "Segurança do ambiente/ferramenta de backup", "Performance", "Ambiente", false, "Semestral"),
  ess(r("bkp-2", "Backup", "Validação do Backup", "Operation", "Ambiente", false, "Bimestral")),
  ess(r("bkp-3", "Backup", "Health Check", "Operation", "Ambiente", true, "Semanal")),
  sel(r("bkp-4", "Backup", "Teste de restore amostral", "Operation", "Ambiente", false, "Trimestral")),
  sel(r("fin-1", "FinOps", "Relatório de consumo e custo do ambiente", "Operation", "Ambiente", false, "Mensal")),
  sel(r("fin-2", "FinOps", "Identificação de recursos ociosos e rightsizing básico", "Operation", "Ambiente", false, "Trimestral")),
  sel(r("so-1", "Atualizações de SO", "Avaliação e planejamento de patches de SO", "Operation", "Servidor (Ambiente)", false, "Mensal")),
  r("av-1", "Antivírus", "Health Check", "Operation", "Ambiente", false, "Mensal"),
  r("av-2", "Antivírus", "Revisão da política da ferramenta", "Performance", "Ambiente", false, "Trimestral"),
  ess(r("ito-1", "Book ITO", "Apresentação Book ITO", "Operation", "Ambiente", true, "Mensal")),
  r("bd-1", "Banco de Dados", "Análise da Instância", "Operation", "Por Banco", false, "Mensal"),
  r("bd-2", "Banco de Dados", "Análise de segurança da Instância", "Performance", "Por Banco", false, "Trimestral"),
  r("bd-3", "Banco de Dados", "Health check", "Operation", "Por Banco", false, "Semanal"),
  r("bd-4", "Banco de Dados", "Teste de desastre recovery", "Performance", "Por Banco", false, "Semestral"),
  r("fw-1", "Firewall", "Análise das regras de entrada aplicadas", "Performance", "Por Firewall", false, "Semestral"),
  r("fw-2", "Firewall", "Análise de versões e correções de versões", "Performance", "Por Firewall", false, "Mensal"),
  r("fw-3", "Firewall", "Backup das configurações do Firewall", "Operation", "Por Firewall", false, "Mensal"),
  r("fw-4", "Firewall", "Health Check", "Operation", "Por Firewall", false, "Quinzenal"),
  r("cl-1", "Cloud", "Análise de capacidade cloud", "Performance", "Por Ambiente", false, "Semestral"),
  ess(r("cl-2", "Cloud", "Health check da tecnologia", "Operation", "Por Ambiente", false, "Semanal")),
  r("net-1", "Network", "Switches | Health Check", "Operation", "Por Ativo de Rede", false, "Mensal"),
  ess(r("lnx-1", "Sistema Operacional Linux", "Health Check", "Operation", "Servidor (Ambiente)", true, "Semanal")),
  r("win-1", "Sistema Operacional Windows", "Análise de segurança/compliance do Active Directory (AD)", "Operation", "Servidor (Ambiente)", false, "Mensal"),
  ess(r("win-2", "Sistema Operacional Windows", "Health Check", "Operation", "Servidor (Ambiente)", true, "Semanal")),
  r("pro-1", "Protheus", "Análise de processos críticos do ambiente", "Performance", "Ambiente", false, "Semestral"),
  r("pro-2", "Protheus", "Avaliar ciclo de vida PROTHEUS", "Performance", "Ambiente", false, "Semestral"),
  r("pro-3", "Protheus", "Avaliar Lib", "Performance", "Ambiente", false, "Trimestral"),
  r("pro-4", "Protheus", "Avaliar os binários", "Performance", "Ambiente", false, "Semestral"),
  r("pro-5", "Protheus", "Avaliar pasta System", "Performance", "Ambiente", false, "Trimestral"),
  r("pro-6", "Protheus", "Avaliar Serviços Protheus", "Performance", "Ambiente", false, "Trimestral"),
  r("pro-7", "Protheus", "Revisar stored procedures", "Performance", "Ambiente", false, "Semestral"),
  r("pro-8", "Protheus", "Validação dos usuários ativos no ERP", "Performance", "Ambiente", false, "Semestral"),
  r("vrt-1", "Virtualizadores", "Análise de compliance", "Performance", "Ambiente", false, "Mensal"),
  r("vrt-2", "Virtualizadores", "Análise de segurança", "Performance", "Ambiente", false, "Mensal"),
  r("vrt-3", "Virtualizadores", "Health Check da tecnologia", "Operation", "Ambiente", false, "Semanal"),
  r("vrt-4", "Virtualizadores", "Realizar coleta de dados do consumo atual do ambiente", "Performance", "Ambiente", false, "Mensal"),
  r("vrt-5", "Virtualizadores", "Teste da Estrutura de Contingência dos Virtualizadores", "Performance", "Ambiente", false, "Anual"),
];

export const ROTINAS_DEFAULT: Rotina[] = ajustarRotinasCloud(ROTINAS_SEMENTE);