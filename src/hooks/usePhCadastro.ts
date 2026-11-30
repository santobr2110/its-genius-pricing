import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { PhNivel, PhParam, PhTecnologia, PhTemplate } from "@/lib/pacoteHoras/calc";

/** Cadastro vivo do Pacote de Horas (níveis, tecnologias, parâmetros, templates). */
export function usePhCadastro() {
  const [niveis, setNiveis] = useState<PhNivel[]>([]);
  const [tecnologias, setTecnologias] = useState<PhTecnologia[]>([]);
  const [params, setParams] = useState<PhParam[]>([]);
  const [templates, setTemplates] = useState<PhTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    const [a, b, c, d] = await Promise.all([
      supabase.from("ph_niveis").select("*").order("ordem"),
      supabase.from("ph_tecnologias").select("*").order("ordem"),
      supabase.from("ph_params").select("*").order("ordem"),
      supabase.from("ph_templates").select("*").order("created_at", { ascending: false }),
    ]);
    const err = a.error || b.error || c.error || d.error;
    setError(err ? err.message : null);
    if (!err) {
      setNiveis((a.data ?? []) as unknown as PhNivel[]);
      setTecnologias((b.data ?? []) as unknown as PhTecnologia[]);
      setParams((c.data ?? []) as unknown as PhParam[]);
      setTemplates((d.data ?? []) as unknown as PhTemplate[]);
    }
    setLoading(false);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  return { niveis, tecnologias, params, templates, loading, error, refresh };
}
export type PhCadastro = ReturnType<typeof usePhCadastro>;
