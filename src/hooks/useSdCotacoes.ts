import { useQuery, useQueryClient } from "@tanstack/react-query";
import { inserirComCodigoLivre } from "@/lib/pricing/codigoCotacao";
import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { SnapshotSd } from "@/lib/serviceDesk/snapshot";
import type { ConfigSd, CotacaoAtualSd, GatesSd, SitePresencial } from "@/pages/serviceDesk/useSdState";

export const SD_GROUP = "ito";
export const SD_OFFERING = "smart-service-desk";

export interface EmissaoSd { versao: number; emitidaEm: string; validaAte: string | null; snapshotVersao: number; custoTotal: number; precoVenda: number; rentabilidadePerc: number }
export interface SdPayload { gates: GatesSd; sites: SitePresencial[]; config?: ConfigSd; resumo?: { precoFinalTotal?: number } & Record<string, unknown>;
  /** Ausente nas cotações anteriores ao SD8: abrem em modo vivo. */
  snapshot?: SnapshotSd<GatesSd, SitePresencial, ConfigSd>; emissoes?: EmissaoSd[] }
export type SdMeta = Pick<CotacaoAtualSd, "gerenteConta" | "especialistaBU" | "salesforce" | "arquitetoBU">;
export interface SdCotacao {
  id: string; name: string; client_name: string | null; quote_code: string | null;
  account_manager: string | null; bu_specialist: string | null; salesforce_code: string | null; bu_architect: string | null;
  payload: SdPayload; updated_at: string; user_id: string; saved_by_name?: string | null;
}

/** Próximo código ITS-SD-AAAAMMDD-NNN (mesma rotina do Pacote de Horas). */
export function proximoCodigoSd(existentes: (string | null)[], hoje = new Date()): string {
  const d = `${hoje.getFullYear()}${String(hoje.getMonth() + 1).padStart(2, "0")}${String(hoje.getDate()).padStart(2, "0")}`;
  const pre = `ITS-SD-${d}-`;
  const max = existentes.reduce((m, c) => (c?.startsWith(pre) ? Math.max(m, Number(c.slice(pre.length)) || 0) : m), 0);
  return `${pre}${String(max + 1).padStart(3, "0")}`;
}

/** Cotações do Smart Service Desk em pricing_presets (ito/smart-service-desk). Exclusão é soft delete (Lixeira do Admin). */
export function useSdCotacoes() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["sd-cotacoes", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("pricing_presets")
        .select("id,name,client_name,quote_code,account_manager,bu_specialist,salesforce_code,bu_architect,payload,updated_at,user_id")
        .eq("group_slug", SD_GROUP).eq("offering_slug", SD_OFFERING).is("deleted_at", null).order("updated_at", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as unknown as SdCotacao[];
      const ids = Array.from(new Set(rows.map((r) => r.user_id)));
      if (ids.length) {
        const { data: profs } = await supabase.from("profiles").select("id,full_name,email").in("id", ids);
        const m = new Map((profs ?? []).map((p) => [p.id as string, p]));
        rows.forEach((r) => { const p = m.get(r.user_id); r.saved_by_name = p?.full_name ?? p?.email ?? null; });
      }
      return rows;
    },
  });
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["sd-cotacoes"] }), [qc]);

  const salvar = useCallback(async (id: string | null, name: string, clientName: string, payload: SdPayload, meta: SdMeta = {}) => {
    if (!user) throw new Error("Sessão expirada");
    const extra = { account_manager: meta.gerenteConta?.trim() || null, bu_specialist: meta.especialistaBU?.trim() || null,
      salesforce_code: meta.salesforce?.trim() || null, bu_architect: meta.arquitetoBU?.trim() || null };
    const { data: atual } = id ? await supabase.from("pricing_presets").select("deleted_at,quote_code,payload").eq("id", id).maybeSingle() : { data: null };
    let res: { id: string; codigo: string | null };
    if (id && atual && !atual.deleted_at) {
      // Emissões nunca se perdem num novo salvamento.
      const emissoes = payload.emissoes ?? ((atual.payload as unknown as SdPayload | null)?.emissoes);
      const final = emissoes ? { ...payload, emissoes } : payload;
      const { error } = await supabase.from("pricing_presets").update({ name, client_name: clientName || null, ...extra, payload: final as never }).eq("id", id);
      if (error) throw error;
      res = { id, codigo: atual.quote_code as string | null };
    } else {
      const { data: codes } = await supabase.from("pricing_presets").select("quote_code").like("quote_code", "ITS-SD-%");
      const { data, codigo: quote_code } = await inserirComCodigoLivre(proximoCodigoSd((codes ?? []).map((c) => c.quote_code)), (quote_code) =>
        supabase.from("pricing_presets").insert({ user_id: user.id, name, client_name: clientName || null, ...extra,
        payload: payload as never, group_slug: SD_GROUP, offering_slug: SD_OFFERING, quote_code }).select("id").single());
      res = { id: data.id as string, codigo: quote_code };
    }
    await refresh();
    return res;
  }, [user, refresh]);

  const excluir = useCallback(async (id: string) => {
    const { error } = await supabase.from("pricing_presets").update({ deleted_at: new Date().toISOString(), deleted_by: user?.id ?? null }).eq("id", id);
    if (error) throw error; await refresh();
  }, [user, refresh]);

  return { lista: q.data ?? [], loading: q.isLoading, salvar, excluir, refresh };
}
