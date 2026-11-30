import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface SdRotinaRow {
  id: string; nome: string; pacote: string; frequencia: string; chamados_equiv_mes: number;
  execucao: string; automatizada: boolean; ativa: boolean; ordem: number; updated_at: string; updated_by: string | null;
}

/** Catálogo de rotinas preventivas. Sem exclusão: inativar com ativa=false. */
export function useSdRotinas() {
  const { user, can } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["sd_rotinas"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sd_rotinas").select("*").order("ordem");
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, chamados_equiv_mes: Number(r.chamados_equiv_mes) })) as SdRotinaRow[];
    },
  });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["sd_rotinas"] }); void qc.invalidateQueries({ queryKey: ["sd_parametros_calculo"] }); };
  async function salvar(patch: (Partial<SdRotinaRow> & { id?: string })[]) {
    if (!can("page.sd.admin")) throw new Error("Sem permissão para alterar rotinas do Smart Service Desk.");
    for (const p of patch) {
      const { id, updated_at: _u, ...rest } = p;
      const row = { ...rest, updated_by: user?.id ?? null };
      const { error } = id ? await supabase.from("sd_rotinas").update(row as never).eq("id", id) : await supabase.from("sd_rotinas").insert(row as never);
      if (error) throw error;
    }
    refresh();
  }
  return { rotinas: q.data ?? [], loading: q.isLoading, salvar, refresh };
}
