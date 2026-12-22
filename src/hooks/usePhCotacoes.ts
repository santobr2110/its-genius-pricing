import { useQuery, useQueryClient } from "@tanstack/react-query";
import { inserirComCodigoLivre } from "@/lib/pricing/codigoCotacao";
import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { estruturaParaTemplate, proximoCodigoPh, type AtividadePh, type ConfigPh, type LinhaPacotePh, type SnapshotPh } from "@/lib/pacoteHoras/carrinho";
import type { ModeloPropostaPh } from "@/lib/pacoteHoras/proposta";

export const PH_GROUP = "ito";
export const PH_OFFERING = "pacote-horas";

export interface PhEmissao { emitidoEm: string; emitidoPor: string; formato: string; modelo: ModeloPropostaPh }
export interface ArquivoOrigemPh { path: string; nome: string; tamanho: number; enviadoEm: string; viaIa?: boolean }
export interface PhPayload { arquivoOrigem?: ArquivoOrigemPh; linhas: LinhaPacotePh[]; atividades: AtividadePh[]; config: ConfigPh; snapshot?: SnapshotPh; resumo?: Record<string, unknown>; emissoes?: PhEmissao[] }
export interface PhMeta { gerenteConta?: string; especialistaBU?: string; salesforce?: string; arquitetoBU?: string }
export interface PhCotacao {
  id: string; name: string; client_name: string | null; quote_code: string | null;
  account_manager: string | null; bu_specialist: string | null; salesforce_code: string | null; bu_architect: string | null;
  payload: PhPayload; updated_at: string; user_id: string; saved_by_name?: string | null;
}

/** Cotações do Pacote de Horas em pricing_presets (ito/pacote-horas). Todo salvamento gera um template candidato (sem preço/cliente). */
export function usePhCotacoes() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["ph-cotacoes", user?.id], enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("pricing_presets")
        .select("id,name,client_name,quote_code,account_manager,bu_specialist,salesforce_code,bu_architect,payload,updated_at,user_id")
        .eq("group_slug", PH_GROUP).eq("offering_slug", PH_OFFERING).is("deleted_at", null).order("updated_at", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as unknown as PhCotacao[];
      const ids = Array.from(new Set(rows.map((r) => r.user_id)));
      if (ids.length) {
        const { data: profs } = await supabase.from("profiles").select("id,full_name,email").in("id", ids);
        const m = new Map((profs ?? []).map((p) => [p.id as string, p]));
        rows.forEach((r) => { const p = m.get(r.user_id); r.saved_by_name = p?.full_name ?? p?.email ?? null; });
      }
      return rows;
    },
  });
  const refresh = useCallback(() => qc.invalidateQueries({ queryKey: ["ph-cotacoes"] }), [qc]);

  const salvar = useCallback(async (id: string | null, name: string, clientName: string, payload: PhPayload, meta: PhMeta = {}) => {
    if (!user) throw new Error("Sessão expirada");
    const extra = { account_manager: meta.gerenteConta?.trim() || null, bu_specialist: meta.especialistaBU?.trim() || null,
      salesforce_code: meta.salesforce?.trim() || null, bu_architect: meta.arquitetoBU?.trim() || null };
    const { data: atual } = id ? await supabase.from("pricing_presets").select("payload,deleted_at,quote_code").eq("id", id).maybeSingle() : { data: null };
    let res: { id: string; codigo: string | null };
    if (id && atual && !atual.deleted_at) {
      const emissoes = (atual.payload as { emissoes?: unknown[] } | null)?.emissoes;
      const { error } = await supabase.from("pricing_presets").update({ name, client_name: clientName || null, ...extra, payload: (emissoes ? { ...payload, emissoes } : payload) as never }).eq("id", id);
      if (error) throw error;
      res = { id, codigo: atual.quote_code as string | null };
    } else {
      const { data: codes } = await supabase.from("pricing_presets").select("quote_code").like("quote_code", "ITS-PH-%");
      const { data, codigo: quote_code } = await inserirComCodigoLivre(proximoCodigoPh((codes ?? []).map((c) => c.quote_code)), (quote_code) =>
        supabase.from("pricing_presets").insert({ user_id: user.id, name, client_name: clientName || null, ...extra,
        payload: payload as never, group_slug: PH_GROUP, offering_slug: PH_OFFERING, quote_code }).select("id").single());
      res = { id: data.id as string, codigo: quote_code };
    }
    // Biblioteca: uma candidata por cotação (atualizada enquanto não for publicada).
    const m = payload.config.modalidade;
    const estrutura = estruturaParaTemplate(m, payload.linhas, payload.atividades);
    const horas = m === "pacote" ? payload.linhas.reduce((s, l) => s + l.horas, 0) : payload.atividades.reduce((s, a) => s + a.horas, 0);
    const { data: ex } = await supabase.from("ph_templates").select("id,status").eq("origem_cotacao_id", res.id).eq("status", "candidata").maybeSingle();
    const tpl = { nome: name, modalidade: m, nivel_id: m === "pacote" ? payload.linhas[0]?.nivelId ?? null : null, horas_padrao: horas, estrutura: estrutura as never };
    if (ex) await supabase.from("ph_templates").update(tpl).eq("id", ex.id);
    else await supabase.from("ph_templates").insert({ ...tpl, origem_cotacao_id: res.id, status: "candidata", created_by: user.id });
    await refresh();
    return res;
  }, [user, refresh]);

  const excluir = useCallback(async (id: string) => {
    const { error } = await supabase.from("pricing_presets").update({ deleted_at: new Date().toISOString(), deleted_by: user?.id ?? null }).eq("id", id);
    if (error) throw error; await refresh();
  }, [user, refresh]);

  const registrarEmissao = useCallback(async (id: string, e: PhEmissao) => {
    const { data } = await supabase.from("pricing_presets").select("payload").eq("id", id).maybeSingle();
    const p = (data?.payload ?? {}) as unknown as PhPayload;
    const { error } = await supabase.from("pricing_presets").update({ payload: { ...p, emissoes: [...(p.emissoes ?? []), e] } as never }).eq("id", id);
    if (error) throw error; await refresh();
  }, [refresh]);

  return { lista: q.data ?? [], loading: q.isLoading, salvar, excluir, registrarEmissao, refresh };
}
