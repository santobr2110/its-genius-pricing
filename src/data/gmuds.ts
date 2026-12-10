import { FREQ_TO_EXECUCOES_MES } from "@/data/frequencias";
export type GmudTipo = "Padrão" | "Normal" | "Emergencial";
export type GmudComplexidade = "Baixa" | "Média" | "Alta";
export type GmudOferta = "Operation" | "Performance" | "Ambas";
export type GmudFrequencia =
  | "Semanal"
  | "Quinzenal"
  | "Mensal"
  | "Bimestral"
  | "Trimestral"
  | "Semestral"
  | "Anual";

export const GMUD_TIPOS: GmudTipo[] = ["Padrão", "Normal", "Emergencial"];
export const GMUD_COMPLEXIDADES: GmudComplexidade[] = ["Baixa", "Média", "Alta"];
export const GMUD_OFERTAS: GmudOferta[] = ["Operation", "Performance", "Ambas"];
export const GMUD_FREQUENCIAS: GmudFrequencia[] = [
  "Semanal",
  "Quinzenal",
  "Mensal",
  "Bimestral",
  "Trimestral",
  "Semestral",
  "Anual",
];

// Conversão de frequência para chamados/mês equivalentes.
export const GMUD_FREQ_TO_CHAMADOS: Record<GmudFrequencia, number> = FREQ_TO_EXECUCOES_MES;

export const CAC_FACTOR_GMUD = 0.2;

export interface Gmud {
  id: string;
  tipo: GmudTipo;
  descricao: string;
  complexidade: GmudComplexidade;
  oferta: GmudOferta;
  frequencia: GmudFrequencia;
  chamadosMes: number;
  cac: number;
  /** Faz parte do escopo Essencial (ausente = false). */
  essencial?: boolean;
}

const g = (
  id: string,
  tipo: GmudTipo,
  descricao: string,
  complexidade: GmudComplexidade,
  oferta: GmudOferta,
  frequencia: GmudFrequencia,
): Gmud => {
  const chamadosMes = GMUD_FREQ_TO_CHAMADOS[frequencia];
  return {
    id,
    tipo,
    descricao,
    complexidade,
    oferta,
    frequencia,
    chamadosMes,
    cac: +(chamadosMes * CAC_FACTOR_GMUD).toFixed(4),
  };
};

export const GMUDS_DEFAULT: Gmud[] = [
  { ...g("gmud-1", "Padrão", "Aplicação de patches/atualizações pré-aprovadas", "Baixa", "Operation", "Semanal"), essencial: true },
  g("gmud-2", "Padrão", "Reinicialização programada de serviços", "Baixa", "Operation", "Quinzenal"),
  g("gmud-3", "Normal", "Mudança de configuração em servidores", "Média", "Operation", "Quinzenal"),
  g("gmud-4", "Normal", "Atualização de regras de Firewall", "Média", "Performance", "Mensal"),
  g("gmud-5", "Normal", "Implantação de nova aplicação ou serviço", "Alta", "Performance", "Bimestral"),
  { ...g("gmud-6", "Emergencial", "Correção crítica de incidente em produção", "Alta", "Ambas", "Bimestral"), essencial: true },
];

// =====================================================================
// Distribuição da demanda de GMUDs entre N2 e N3 e cálculo de custo
// =====================================================================

export interface GmudCostInput {
  custoPorChamadoN2: number;
  tempoMedioChamadoN3: number;
  valorHoraN3: number;
  percN2: number;
  percN3: number;
}

export interface GmudComputed {
  id: string;
  tipo: GmudTipo;
  descricao: string;
  frequencia: GmudFrequencia;
  chamadosMes: number;
  chamadosN2: number;
  chamadosN3: number;
  horasN3: number;
  custoN2: number;
  custoN3: number;
  custo: number;
}

export function computeGmud(g: Gmud, input: GmudCostInput): GmudComputed {
  const sum = (input.percN2 + input.percN3) || 100;
  const pN2 = input.percN2 / sum;
  const pN3 = input.percN3 / sum;
  const chamadosN2 = g.chamadosMes * pN2;
  const chamadosN3 = g.chamadosMes * pN3;
  const horasN3 = chamadosN3 * input.tempoMedioChamadoN3;
  const custoN2 = chamadosN2 * input.custoPorChamadoN2;
  const custoN3 = horasN3 * input.valorHoraN3;
  return {
    id: g.id,
    tipo: g.tipo,
    descricao: g.descricao,
    frequencia: g.frequencia,
    chamadosMes: g.chamadosMes,
    chamadosN2,
    chamadosN3,
    horasN3,
    custoN2,
    custoN3,
    custo: custoN2 + custoN3,
  };
}

/** "Ambas" entra no bucket Operation (camada mais baixa que paga a GMUD). */
export function bucketGmuds(todas: Gmud[], opts?: { escopoEssencial?: boolean }) {
  // Escopo Essencial: só as GMUDs marcadas; sem opts, comportamento de sempre.
  const gmuds = opts?.escopoEssencial ? todas.filter((g) => g.essencial) : todas;
  return {
    operation: gmuds.filter((g) => g.oferta === "Operation" || g.oferta === "Ambas"),
    performance: gmuds.filter((g) => g.oferta === "Performance"),
  };
}