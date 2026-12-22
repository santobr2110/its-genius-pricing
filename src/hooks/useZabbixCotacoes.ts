import { useQuery, useQueryClient } from "@tanstack/react-query";
import { inserirComCodigoLivre } from "@/lib/pricing/codigoCotacao";
import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { proximoCodigoZBX, type ConfigZbx, type LinhaZbx, type SnapshotZbx } from "@/lib/zabbix/carrinho";

export const ZBX_GROUP = "observabilidade";
export const ZBX_OFFERING = "subscricoes-zabbix";

export interface ZabbixPayload { linhas: LinhaZbx[]; config: ConfigZbx; snapshot?: SnapshotZbx; resumo?: Record<string, unknown> }
export interface ZabbixMeta { gerenteConta?: string; especialistaBU?: string; salesforce?: string; arquitetoBU?: string }
export interface ZabbixCotacao {
  id: string; name: string; client_name: string | null; quote_code: string | null;
  account_manager: string | null; bu_specialist: string | null; salesforce_code: string | null; bu_architect: string | null;
  payload: ZabbixPayload; updated_at: string; user_id: string;
  saved_by_name?: string | null; saved_by_email?: string | null;
}

/** Cotações de Subscrições Zabbix em pricing_presets (observabilidade/subscricoes-zabbix). */
export function useZabbixCotacoes() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["zbx-cotacoes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("pricing_presets")
        .select("id,name,client_name,quote_code,account_manager,bu_specialist,salesforce_code,bu_architect,payload,updated_at,user_id")
        .eq("group_slug", ZBX_GROUP).eq("offering_slug", ZBX_OFFERING).is("deleted_at", null)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as unknown as ZabbixCotacao[];
      const ids = Array.from(new Set(rows.map((r) => r.user_id)));
      if (ids.length) {
        const { data: profs } = await supabase.from("profiles").select("id,full_name,email").in("id", ids);
        const m = new Map((profs ?? []).map((p) => [p.id as string, p]));
        rows.forEach((r) => { const p = m.get(r.user_id); r.saved_by_name = p?.full_name ?? null; r.saved_by_email = p?.email ?? null; });
      }
      return rows;
    },
  });
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["zbx-cotacoes"] }), [qc]);

  const salvar = useCallback(async (id: string | null, name: string, clientName: string, payload: ZabbixPayload, meta: ZabbixMeta = {}) => {
    const extra = {
      account_manager: meta.gerenteConta?.trim() || null, bu_specialist: meta.especialistaBU?.trim() || null,
      salesforce_code: meta.salesforce?.trim() || null, bu_architect: meta.arquitetoBU?.trim() || null,
    };
    if (!user) throw new Error("Sessão expirada");
    const { data: atual } = id
      ? await supabase.from("pricing_presets").select("payload,deleted_at,quote_code").eq("id", id).maybeSingle()
      : { data: null };
    if (id && atual && !atual.deleted_at) {
      const emissoes = (atual.payload as { emissoes?: unknown[] } | null)?.emissoes;
      const merged = emissoes ? { ...payload, emissoes } : payload;
      const { error } = await supabase.from("pricing_presets").update({ name, client_name: clientName || null, ...extra, payload: merged as never }).eq("id", id);
      if (error) throw error;
      await refresh();
      return { id, codigo: atual.quote_code as string | null };
    }
    const { data: codes } = await supabase.from("pricing_presets").select("quote_code").like("quote_code", "ITS-ZBX-%");
    const { data, codigo: quote_code } = await inserirComCodigoLivre(proximoCodigoZBX((codes ?? []).map((c) => c.quote_code)), (quote_code) =>
      supabase.from("pricing_presets").insert({
      user_id: user.id, name, client_name: clientName || null, ...extra, payload: payload as never,
      group_slug: ZBX_GROUP, offering_slug: ZBX_OFFERING, quote_code,
    }).select("id").single());
    await refresh();
    return { id: data.id as string, codigo: quote_code };
  }, [user, refresh]);

  const excluir = useCallback(async (id: string) => {
    const { error } = await supabase.from("pricing_presets").update({ deleted_at: new Date().toISOString(), deleted_by: user?.id ?? null }).eq("id", id);
    if (error) throw error;
    await refresh();
  }, [user, refresh]);

  const editarDados = useCallback(async (id: string, d: { name: string; client_name: string; account_manager: string; bu_specialist: string; salesforce_code: string; bu_architect: string }) => {
    const t = (s: string) => s.trim() || null;
    const { error } = await supabase.from("pricing_presets").update({
      name: d.name.trim() || "Sem nome", client_name: t(d.client_name), account_manager: t(d.account_manager),
      bu_specialist: t(d.bu_specialist), salesforce_code: t(d.salesforce_code), bu_architect: t(d.bu_architect),
    }).eq("id", id);
    if (error) throw error;
    await refresh();
  }, [refresh]);

  const transferir = useCallback(async (id: string, novoDono: string) => {
    const { error } = await supabase.rpc("transfer_pricing_preset", { _preset_id: id, _new_owner: novoDono });
    if (error) throw error;
    await refresh();
  }, [refresh]);

  return { lista: q.data ?? [], loading: q.isLoading, salvar, excluir, editarDados, transferir, refresh };
}
