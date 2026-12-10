CREATE TABLE public.bkp_params (
  key text PRIMARY KEY,
  label text NOT NULL,
  value jsonb NOT NULL DEFAULT 'null'::jsonb,
  tipo text NOT NULL DEFAULT 'number',
  status text NOT NULL DEFAULT 'a_confirmar',
  descricao text,
  ordem integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bkp_params TO authenticated;
GRANT ALL ON public.bkp_params TO service_role;
ALTER TABLE public.bkp_params ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bkp params read" ON public.bkp_params FOR SELECT TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'page.bkp.view')) OR (select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE POLICY "bkp params insert" ON public.bkp_params FOR INSERT TO authenticated
  WITH CHECK ((select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE POLICY "bkp params update" ON public.bkp_params FOR UPDATE TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'page.bkp.admin')))
  WITH CHECK ((select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE POLICY "bkp params delete" ON public.bkp_params FOR DELETE TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE TRIGGER bkp_params_touch BEFORE UPDATE ON public.bkp_params FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.bkp_rotinas (
  id text PRIMARY KEY,
  nome text NOT NULL,
  frequencia text NOT NULL DEFAULT 'Mensal',
  execucoes_mes numeric NOT NULL DEFAULT 1,
  horas_execucao numeric NOT NULL DEFAULT 1,
  abrangencia text NOT NULL DEFAULT 'ambiente',
  automatizada boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'a_confirmar',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bkp_rotinas TO authenticated;
GRANT ALL ON public.bkp_rotinas TO service_role;
ALTER TABLE public.bkp_rotinas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bkp rotinas read" ON public.bkp_rotinas FOR SELECT TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'page.bkp.view')) OR (select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE POLICY "bkp rotinas insert" ON public.bkp_rotinas FOR INSERT TO authenticated
  WITH CHECK ((select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE POLICY "bkp rotinas update" ON public.bkp_rotinas FOR UPDATE TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'page.bkp.admin')))
  WITH CHECK ((select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE POLICY "bkp rotinas delete" ON public.bkp_rotinas FOR DELETE TO authenticated
  USING ((select public.has_permission((select auth.uid()), 'page.bkp.admin')));
CREATE TRIGGER bkp_rotinas_touch BEFORE UPDATE ON public.bkp_rotinas FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.bkp_params (key, label, tipo, value, status, descricao, ordem) VALUES
  ('peso_um_protegido', 'Peso em UM do servidor protegido', 'number', '0.2', 'a_confirmar', NULL, 10),
  ('nvps_protegido', 'NVPS por servidor protegido', 'number', '0.2', 'a_confirmar', NULL, 20),
  ('peso_um_servidor_backup', 'Peso em UM do servidor da infra de backup', 'number', '1.0', 'confirmado', NULL, 30),
  ('nvps_servidor_backup', 'NVPS por servidor da infra de backup', 'number', '2.5', 'confirmado', NULL, 40),
  ('taxa_chamados_protegido', 'Falhas + restores por servidor protegido/mês', 'number', '0.35', 'a_confirmar', NULL, 50),
  ('minutos_por_chamado_n1', 'Minutos de N1 por chamado (regra do Flow)', 'number', '15', 'confirmado', NULL, 60),
  ('custo_hora_n1', 'Custo/hora médio N1 (R$)', 'number', '33.60', 'a_confirmar', NULL, 70),
  ('custo_hora_n3', 'Custo/hora N3 (R$)', 'number', '120', 'a_confirmar', NULL, 80),
  ('custo_proxy', 'Custo mensal por proxy (R$)', 'number', '35', 'confirmado', NULL, 90),
  ('horas_n3_min', 'Horas N3 avulsas — mínimo', 'number', '0', 'decisao', NULL, 100),
  ('horas_n3_max', 'Horas N3 avulsas — máximo', 'number', '20', 'decisao', NULL, 110),
  ('fator_rotina_automatizada_perc', '% do custo aplicado a rotina automatizada', 'percent', '20', 'reuso', NULL, 120),
  ('piso_mensal_venda', 'Piso mensal de preço de venda (R$)', 'number', '1000', 'a_confirmar', NULL, 130),
  ('rentabilidade_padrao_perc', 'ROI-alvo', 'percent', '20', 'confirmado', NULL, 140),
  ('irpj_csll_convencao', 'Convenção IR/CSLL', 'text', '"roi_ito"', 'confirmado', NULL, 150),
  ('comissao_perc', 'Comissão', 'percent', '6.10', 'confirmado', NULL, 160),
  ('encargos_financeiros_perc', 'Encargos financeiros', 'percent', '0', 'confirmado', NULL, 170),
  ('produto_padrao', 'Código do produto (fiscal)', 'text', '""', 'decisao', 'Vazio = usa o vínculo fiscal de Flow.M1 do Smart ITO.', 180),
  ('municipio_padrao', 'Município de faturamento', 'text', '"Joinville"', 'reuso', NULL, 190),
  ('fator_plataforma_m1', 'Fator de plataforma do nível M1', 'number', '0.65', 'reuso', 'Cópia inicial do Smart ITO (nível M1).', 200),
  ('piso_manutencao_m1', 'Piso de manutenção por UM do nível M1 (R$)', 'number', '0.25', 'reuso', 'Cópia inicial do Smart ITO (nível M1).', 210),
  ('faixas_um_m1', 'Faixas de custo por UM (M1)', 'json', '[{"de":0,"ate":50,"custoBaseUM":11.6},{"de":50,"ate":150,"custoBaseUM":9.5},{"de":150,"ate":300,"custoBaseUM":6.3},{"de":300,"ate":600,"custoBaseUM":4.7},{"de":600,"ate":100000,"custoBaseUM":2.2}]', 'reuso', 'Cópia inicial das faixas do Smart ITO; a partir daqui o módulo mantém a própria cópia.', 220),
  ('portes', 'Portes do ambiente por NVPS', 'json', '[{"nome":"Nano","limiteSuperior":50,"fatorCarga":0.8},{"nome":"Micro","limiteSuperior":100,"fatorCarga":0.9},{"nome":"Small","limiteSuperior":250,"fatorCarga":1.0},{"nome":"Medium","limiteSuperior":1000,"fatorCarga":1.12},{"nome":"Large","limiteSuperior":2500,"fatorCarga":1.3},{"nome":"xLarge","limiteSuperior":5000,"fatorCarga":1.55},{"nome":"2xLarge","limiteSuperior":10000,"fatorCarga":1.85}]', 'reuso', 'Cópia inicial dos portes do Smart ITO; a partir daqui o módulo mantém a própria cópia.', 230);

INSERT INTO public.bkp_rotinas (id, nome, frequencia, execucoes_mes, horas_execucao, abrangencia, automatizada, ativo, ordem, status) VALUES
  ('bkp-hc', 'Health Check da ferramenta de backup', 'Semanal', 4.33, 0.25, 'ambiente', true, true, 10, 'a_confirmar'),
  ('bkp-val', 'Validação do Backup', 'Bimestral', 0.5, 1, 'ambiente', false, true, 20, 'a_confirmar'),
  ('bkp-rst', 'Teste de restore amostral', 'Trimestral', 0.333, 2, 'ambiente', false, true, 30, 'a_confirmar'),
  ('bkp-ret', 'Revisão de retenção e capacidade do repositório', 'Trimestral', 0.333, 1, 'ambiente', false, true, 40, 'a_confirmar'),
  ('bkp-seg', 'Segurança do ambiente de backup', 'Semestral', 0.167, 2, 'ambiente', false, true, 50, 'a_confirmar'),
  ('bkp-rel', 'Relatório mensal de conformidade de backup', 'Mensal', 1, 1, 'ambiente', false, true, 60, 'a_confirmar');