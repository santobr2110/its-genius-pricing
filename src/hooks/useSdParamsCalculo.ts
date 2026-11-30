import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SdPerfilRow } from "@/hooks/useSdPerfis";
import type { RotinaCatalogo } from "@/lib/serviceDesk/rotinas";

/** Valores de sistema necessários ao cálculo do preço (via função dedicada): quem só cota (page.sd.view) não lê as tabelas sd_*. */
export function useSdParamsCalculo() {
  const q = useQuery({
    queryKey: ["sd_parametros_calculo"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sd_parametros_calculo");
      // 42501 = sem acesso à oferta: estado vazio, sem quebrar a tela.
      if (error?.code === "42501") return null;
      if (error) throw error;
      return data as unknown as { params: { key: string; tipo: string; value: unknown }[]; perfis: { papel: string; salario_base: number; padrao: boolean; ativo: boolean }[]; rotinas: { nome: string; pacote: string; chamados_equiv_mes: number; execucao: string; automatizada: boolean; ativa: boolean }[] };
    },
  });
  return useMemo(() => {
    const d = q.data;
    const params: Record<string, unknown> = {};
    for (const r of d?.params ?? []) {
      if (r.tipo === "json") { params[r.key] = r.value; continue; }
      const n = Number(r.value); params[r.key] = Number.isFinite(n) ? n : r.value;
    }
    const perfis = (d?.perfis ?? []).map((p) => ({ ...p, salario_base: Number(p.salario_base) })) as SdPerfilRow[];
    const rotinas: RotinaCatalogo[] = (d?.rotinas ?? []).map((r) => ({
      nome: r.nome, pacote: r.pacote === "Avancado" ? "Avancado" : "Base", chamadosEquivMes: Number(r.chamados_equiv_mes),
      execucao: r.execucao === "field" ? "field" : "remoto", automatizada: r.automatizada, ativa: r.ativa,
    }));
    const semAcesso = q.data === null;
    return { params, perfis, rotinas, loading: q.isLoading, erro: semAcesso ? new Error("Sem acesso ao Smart Service Desk") : (q.error as Error | null) };
  }, [q.data, q.isLoading, q.error]);
}
