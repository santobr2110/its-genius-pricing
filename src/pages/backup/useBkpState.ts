import { usePersistentState } from "@/hooks/usePersistentState";
import { SMART_FLOW_BACKUP_NS } from "@/lib/offerings";
import { ENTRADA_BKP_PADRAO, type EntradaBkp } from "@/lib/backup/calc";

export const BKP_BASE = "/smart-flow-backup";

export interface CotacaoAtualBkp { cliente: string }
export const COTACAO_BKP_VAZIA: CotacaoAtualBkp = { cliente: "" };
/** Condições da cotação; município nulo = município padrão dos parâmetros. */
export interface ConfigBkp { municipio: string | null }
export const CONFIG_BKP_PADRAO: ConfigBkp = { municipio: null };

// Chaves sempre completas: sem o prefixo, usePersistentState grava sob ito.smart-ito.
export function useBkpState() {
  const [entrada, setEntrada] = usePersistentState<EntradaBkp>(`${SMART_FLOW_BACKUP_NS}entrada`, ENTRADA_BKP_PADRAO);
  const [atual, setAtual] = usePersistentState<CotacaoAtualBkp>(`${SMART_FLOW_BACKUP_NS}atual`, COTACAO_BKP_VAZIA);
  const [config, setConfig] = usePersistentState<ConfigBkp>(`${SMART_FLOW_BACKUP_NS}config`, CONFIG_BKP_PADRAO);
  return {
    entrada: { ...ENTRADA_BKP_PADRAO, ...entrada }, setEntrada, atual: { ...COTACAO_BKP_VAZIA, ...atual }, setAtual,
    config: { ...CONFIG_BKP_PADRAO, ...config }, setConfig,
  };
}
