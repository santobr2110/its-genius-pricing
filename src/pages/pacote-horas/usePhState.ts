import { usePersistentState } from "@/hooks/usePersistentState";
import type { ArquivoOrigemPh } from "@/hooks/usePhCotacoes";
import { CONFIG_PH_PADRAO, type AtividadePh, type ConfigPh, type LinhaPacotePh, type SnapshotPh } from "@/lib/pacoteHoras/carrinho";

export const PH_BASE = "/pacote-horas";
export interface CotacaoAtualPh { id: string | null; nome: string; cliente: string; codigo: string | null; gerenteConta?: string; especialistaBU?: string; salesforce?: string; arquitetoBU?: string }
export const COTACAO_PH_VAZIA: CotacaoAtualPh = { id: null, nome: "", cliente: "", codigo: null, gerenteConta: "", especialistaBU: "", salesforce: "", arquitetoBU: "" };

export function usePhState() {
  const [linhas, setLinhas] = usePersistentState<LinhaPacotePh[]>("ito.pacote-horas.linhas", []);
  const [atividades, setAtividades] = usePersistentState<AtividadePh[]>("ito.pacote-horas.atividades", []);
  const [config, setConfig] = usePersistentState<ConfigPh>("ito.pacote-horas.config", CONFIG_PH_PADRAO);
  const [atual, setAtual] = usePersistentState<CotacaoAtualPh>("ito.pacote-horas.atual", COTACAO_PH_VAZIA);
  const [snapshot, setSnapshot] = usePersistentState<SnapshotPh | null>("ito.pacote-horas.snapshot", null);
  const [arquivo, setArquivo] = usePersistentState<ArquivoOrigemPh | null>("ito.pacote-horas.arquivo", null);
  return { arquivo, setArquivo, linhas, setLinhas, atividades, setAtividades, config: { ...CONFIG_PH_PADRAO, ...config }, setConfig, atual, setAtual, snapshot, setSnapshot };
}
