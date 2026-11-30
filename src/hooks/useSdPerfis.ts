import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface SdPerfilRow {
  id: string; papel: string; senioridade: string; salario_base: number; padrao: boolean;
  ativo: boolean; ordem: number; status: string; updated_at: string; updated_by: string | null;
}

export function useSdPerfis() {
  const { user, can } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["sd_perfis"],
    queryFn: async () => {
      const { data, error } = await supabase.from("sd_perfis").select("*").order("ordem");
      if (error) throw error;
      return (data ?? []).map((r) => ({ ...r, salario_base: Number(r.salario_base) })) as SdPerfilRow[];
    },
  });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["sd_perfis"] }); void qc.invalidateQueries({ queryKey: ["sd_parametros_calculo"] }); };
  /** Atualiza (id) ou inclui (sem id). Marcar padrão desmarca o anterior do mesmo papel antes. */
  async function salvar(patch: (Partial<SdPerfilRow> & { id?: string })[]) {
    if (!can("page.sd.admin")) throw new Error("Sem permissão para alterar perfis do Smart Service Desk.");
    for (const p of patch) {
      const { id, updated_at: _u, ...rest } = p;
      const row = { ...rest, updated_by: user?.id ?? null };
      if (rest.padrao === true && rest.papel) {
        const { error } = await supabase.from("sd_perfis").update({ padrao: false }).eq("papel", rest.papel).neq("id", id ?? "00000000-0000-0000-0000-000000000000");
        if (error) throw error;
      }
      const { error } = id ? await supabase.from("sd_perfis").update(row as never).eq("id", id) : await supabase.from("sd_perfis").insert(row as never);
      if (error) throw error;
    }
    refresh();
  }
  return { perfis: q.data ?? [], loading: q.isLoading, salvar, refresh };
}
