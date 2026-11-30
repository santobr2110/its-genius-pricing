import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface SdParamRow {
  key: string; label: string; descricao: string | null; tipo: string; grupo: string;
  ordem: number; status: string; value: unknown; updated_at: string; updated_by: string | null;
}

/** Converte jsonb uma única vez: números viram number; json fica como está. */
function converter(r: SdParamRow): unknown {
  if (r.tipo === "json") return r.value;
  const n = Number(r.value);
  return Number.isFinite(n) ? n : r.value;
}

/** Parâmetros de sistema do Smart Service Desk (sd_params). Nunca guardam inputs da cotação. */
export function useSdParams() {
  const { user, can } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["sd_params"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sd_params").select("*").order("grupo").order("ordem");
      if (error) throw error;
      return (data ?? []) as SdParamRow[];
    },
  });
  const linhas = q.data ?? [];
  const params = useMemo(() => Object.fromEntries(linhas.map((r) => [r.key, converter(r)])) as Record<string, unknown>, [linhas]);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["sd_params"] }); void qc.invalidateQueries({ queryKey: ["sd_parametros_calculo"] }); };
  async function salvar(patch: { key: string; value: unknown; status?: string }[]) {
    if (!can("page.sd.admin")) throw new Error("Sem permissão para alterar parâmetros do Smart Service Desk.");
    for (const p of patch) {
      const upd: Record<string, unknown> = { value: p.value, updated_by: user?.id ?? null };
      if (p.status) upd.status = p.status;
      const { error } = await supabase.from("sd_params").update(upd as never).eq("key", p.key);
      if (error) throw error;
    }
    refresh();
  }
  return { params, linhas, loading: q.isLoading, erro: q.error as Error | null, salvar, refresh };
}

/** Lê um parâmetro numérico; ausente = erro visível, nunca default silencioso. */
export function sdNum(params: Record<string, unknown>, key: string): number {
  const v = params[key];
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error(`Parâmetro do Smart Service Desk ausente ou inválido: ${key}`);
  return v;
}
