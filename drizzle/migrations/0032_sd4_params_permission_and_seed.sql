DROP POLICY IF EXISTS "sd params read" ON public.sd_params;
DROP POLICY IF EXISTS "sd perfis read" ON public.sd_perfis;
DROP POLICY IF EXISTS "sd rotinas read" ON public.sd_rotinas;
CREATE POLICY "sd params read" ON public.sd_params FOR SELECT TO authenticated USING ((SELECT public.has_permission((SELECT auth.uid()), 'page.sd.params')) OR (SELECT public.has_permission((SELECT auth.uid()), 'page.sd.admin')));
CREATE POLICY "sd perfis read" ON public.sd_perfis FOR SELECT TO authenticated USING ((SELECT public.has_permission((SELECT auth.uid()), 'page.sd.params')) OR (SELECT public.has_permission((SELECT auth.uid()), 'page.sd.admin')));
CREATE POLICY "sd rotinas read" ON public.sd_rotinas FOR SELECT TO authenticated USING ((SELECT public.has_permission((SELECT auth.uid()), 'page.sd.params')) OR (SELECT public.has_permission((SELECT auth.uid()), 'page.sd.admin')));

CREATE OR REPLACE FUNCTION public.sd_parametros_calculo()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.has_permission(auth.uid(), 'page.sd.view') OR public.has_permission(auth.uid(), 'page.sd.params') OR public.has_permission(auth.uid(), 'page.sd.admin')) THEN
    RAISE EXCEPTION 'Sem permissão' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'params', COALESCE((SELECT jsonb_agg(jsonb_build_object('key', key, 'tipo', tipo, 'value', value)) FROM public.sd_params), '[]'::jsonb),
    'perfis', COALESCE((SELECT jsonb_agg(jsonb_build_object('papel', papel, 'salario_base', salario_base, 'padrao', padrao, 'ativo', ativo)) FROM public.sd_perfis WHERE padrao AND ativo), '[]'::jsonb),
    'rotinas', COALESCE((SELECT jsonb_agg(jsonb_build_object('nome', nome, 'pacote', pacote, 'chamados_equiv_mes', chamados_equiv_mes, 'execucao', execucao, 'automatizada', automatizada, 'ativa', ativa)) FROM public.sd_rotinas), '[]'::jsonb)
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.sd_parametros_calculo() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sd_parametros_calculo() TO authenticated, service_role;

INSERT INTO public.sd_params (key, label, descricao, tipo, grupo, ordem, status, value) VALUES
 ('campo.visitaTransladoRS', 'Custo de translado por visita (ida e volta)', NULL, 'moeda', 'campo', 50, 'confirmado', '150'::jsonb),
 ('campo.visitaDuracaoHoras', 'Duração de cada visita', NULL, 'numero', 'campo', 51, 'confirmado', '8'::jsonb),
 ('rotinas.fieldExigeSitePresencial', 'Rotinas de field só contam com site presencial ativo', 'Três rotinas do catálogo são executadas pelo time presencial. Com o valor em false, elas contam mesmo em contrato remoto, reproduzindo a planilha atual. Com true, passam a depender do Gate de atendimento presencial. Decidir na SD5, junto com o módulo de Sites.', 'json', 'rotinas', 1, 'a_confirmar', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;
UPDATE public.sd_params SET value = '[{"de":1,"ate":100,"valor":10},{"de":101,"ate":300,"valor":8},{"de":301,"ate":600,"valor":6.4},{"de":601,"ate":1500,"valor":5.12},{"de":1501,"ate":null,"valor":4.096}]'::jsonb, status = 'confirmado' WHERE key = 'endpoint.faixas';
UPDATE public.sd_params SET status = 'confirmado' WHERE key = 'endpoint.pisoMensal';