import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { BkpParamRow, BkpRotina } from "@/lib/backup/calc";

/** Cadastro do Smart Flow · Gestão de Backup (bkp_params + bkp_rotinas); leitura por page.bkp.view, escrita por page.bkp.admin. */
export function useBkpCadastro() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["bkp-cadastro"],
    queryFn: async () => {
      const [a, b] = await Promise.all([
        supabase.from("bkp_params").select("*").order("ordem"),
        supabase.from("bkp_rotinas").select("*").order("ordem"),
      ]);
      if (a.error) throw a.error;
      if (b.error) throw b.error;
      return { params: (a.data ?? []) as unknown as BkpParamRow[], rotinas: (b.data ?? []) as unknown as BkpRotina[] };
    },
  });
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["bkp-cadastro"] }), [qc]);
  return { params: q.data?.params ?? [], rotinas: q.data?.rotinas ?? [], loading: q.isLoading, error: q.error ? (q.error as Error).message : null, refresh };
}
export type BkpCadastro = ReturnType<typeof useBkpCadastro>;
