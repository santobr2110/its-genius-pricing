import { usePersistentState } from "@/hooks/usePersistentState";
import { SMART_SERVICE_DESK_NS } from "@/lib/offerings";

export const SD_BASE = "/smart-service-desk";

export interface GatesSd {
  modalidade: "Remoto" | "Presencial" | "Hibrido";
  itsm: "Selbetti" | "Cliente integrado" | "Cliente sem integracao";
  janela: "Comercial" | "Estendida" | "24x7";
  volumeDiurno: number;
  volumeNoturno: number;
  percEscalonamentoN2: number;
  rotinasAtivo: boolean;
  presencialAtivo: boolean;
  volumeEndpoints: number;
  tipoOperacao: "Varejo" | "Industria" | "Servicos";
  visitasMes: number;
  /** Só tem efeito em modalidade Remoto; presencial é dedicado por construção. */
  exclusividade: "Compartilhado" | "Dedicado";
}

export const GATES_PADRAO: GatesSd = {
  modalidade: "Remoto", itsm: "Selbetti", janela: "Comercial",
  volumeDiurno: 0, volumeNoturno: 0, percEscalonamentoN2: 0,
  rotinasAtivo: false, presencialAtivo: false, volumeEndpoints: 0,
  tipoOperacao: "Servicos", visitasMes: 0, exclusividade: "Compartilhado",
};

export interface SitePresencial { nome: string; volumeDiurno: number; volumeNoturno: number }

/** Condições financeiras da cotação (editadas em Financeiro › Impostos & Markup). */
export interface ConfigSd { municipio: string; rentabilidadePerc: number; encFinancPerc: number; descontoTotalPerc: number }
export const CONFIG_SD_PADRAO: ConfigSd = { municipio: "Joinville", rentabilidadePerc: 20, encFinancPerc: 0, descontoTotalPerc: 0 };

export interface CotacaoAtualSd { snapshot?: import("@/lib/serviceDesk/snapshot").SnapshotSd<GatesSd, SitePresencial, ConfigSd>; id: string | null; nome: string; cliente: string; codigo: string | null; gerenteConta?: string; especialistaBU?: string; salesforce?: string; arquitetoBU?: string }
export const COTACAO_SD_VAZIA: CotacaoAtualSd = { id: null, nome: "", cliente: "", codigo: null, gerenteConta: "", especialistaBU: "", salesforce: "", arquitetoBU: "" };

// Chaves sempre completas: sem o prefixo, usePersistentState grava sob ito.smart-ito.
export function useSdState() {
  const [gates, setGates] = usePersistentState<GatesSd>(`${SMART_SERVICE_DESK_NS}gates`, GATES_PADRAO);
  const [sites, setSites] = usePersistentState<SitePresencial[]>(`${SMART_SERVICE_DESK_NS}sites`, []);
  const [atual, setAtual] = usePersistentState<CotacaoAtualSd>(`${SMART_SERVICE_DESK_NS}atual`, COTACAO_SD_VAZIA);
  const [config, setConfig] = usePersistentState<ConfigSd>(`${SMART_SERVICE_DESK_NS}config`, CONFIG_SD_PADRAO);
  return { gates: { ...GATES_PADRAO, ...gates }, setGates, sites, setSites, atual, setAtual, config: { ...CONFIG_SD_PADRAO, ...config }, setConfig };
}
