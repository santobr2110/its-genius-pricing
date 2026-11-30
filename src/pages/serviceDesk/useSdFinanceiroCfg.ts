import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { SMART_SERVICE_DESK_NS } from "@/lib/offerings";

/** Produto fiscal e regra de comissão da oferta (app_defaults; gravação por page.sd.admin). */
export const CFG_KEY = `${SMART_SERVICE_DESK_NS}financeiro`;
export interface CfgSd { produtoPadrao?: string; comissaoRegra?: string }

export function useCfgSd() {
  const qc = useQueryClient(); const { user } = useAuth();
  const q = useQuery({
    queryKey: [CFG_KEY],
    queryFn: async () => {
      const { data, error } = await supabase.from("app_defaults").select("value").eq("key", CFG_KEY).maybeSingle();
      if (error) throw error;
      return (data?.value ?? {}) as CfgSd;
    },
  });
  const salvar = async (patch: CfgSd) => {
    const value = { ...(q.data ?? {}), ...patch };
    const { error } = await supabase.from("app_defaults").upsert({ key: CFG_KEY, value: value as never, updated_by: user?.id ?? null }, { onConflict: "key" });
    if (error) throw error;
    await qc.invalidateQueries({ queryKey: [CFG_KEY] });
  };
  return { cfg: q.data ?? {}, loading: q.isLoading, salvar };
}

