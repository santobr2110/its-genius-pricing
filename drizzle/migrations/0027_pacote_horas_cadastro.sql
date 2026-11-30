CREATE TABLE public.ph_niveis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  nome text NOT NULL,
  custo_hora numeric NOT NULL DEFAULT 135,
  ordem integer NOT NULL DEFAULT 0,
  a_confirmar boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ph_niveis TO authenticated;
GRANT ALL ON public.ph_niveis TO service_role;
ALTER TABLE public.ph_niveis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ph niveis read" ON public.ph_niveis FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.view')) OR (select public.has_permission((select auth.uid()),'page.ph.admin')));
CREATE POLICY "ph niveis write" ON public.ph_niveis FOR ALL TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.admin'))) WITH CHECK ((select public.has_permission((select auth.uid()),'page.ph.admin')));

CREATE TABLE public.ph_tecnologias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  familia text NOT NULL,
  nome text NOT NULL,
  nivel_id uuid NOT NULL REFERENCES public.ph_niveis(id),
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  a_confirmar boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (familia, nome)
);
CREATE INDEX ph_tecnologias_nivel_idx ON public.ph_tecnologias(nivel_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ph_tecnologias TO authenticated;
GRANT ALL ON public.ph_tecnologias TO service_role;
ALTER TABLE public.ph_tecnologias ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ph tecnologias read" ON public.ph_tecnologias FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.view')) OR (select public.has_permission((select auth.uid()),'page.ph.admin')));
CREATE POLICY "ph tecnologias write" ON public.ph_tecnologias FOR ALL TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.admin'))) WITH CHECK ((select public.has_permission((select auth.uid()),'page.ph.admin')));

CREATE TABLE public.ph_params (
  key text PRIMARY KEY,
  label text NOT NULL,
  value jsonb NOT NULL DEFAULT 'null'::jsonb,
  tipo text NOT NULL DEFAULT 'text',
  status text NOT NULL DEFAULT 'confirmado',
  descricao text,
  ordem integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ph_params TO authenticated;
GRANT ALL ON public.ph_params TO service_role;
ALTER TABLE public.ph_params ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ph params read" ON public.ph_params FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.view')) OR (select public.has_permission((select auth.uid()),'page.ph.admin')));
CREATE POLICY "ph params write" ON public.ph_params FOR ALL TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.admin'))) WITH CHECK ((select public.has_permission((select auth.uid()),'page.ph.admin')));

CREATE TABLE public.ph_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  modalidade text NOT NULL DEFAULT 'pacote',
  nivel_id uuid REFERENCES public.ph_niveis(id),
  horas_padrao numeric,
  estrutura jsonb NOT NULL DEFAULT '{}'::jsonb,
  conteudo jsonb NOT NULL DEFAULT '{}'::jsonb,
  origem_cotacao_id uuid,
  status text NOT NULL DEFAULT 'candidata',
  ativo boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ph_templates_nivel_idx ON public.ph_templates(nivel_id);
CREATE INDEX ph_templates_origem_idx ON public.ph_templates(origem_cotacao_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ph_templates TO authenticated;
GRANT ALL ON public.ph_templates TO service_role;
ALTER TABLE public.ph_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ph templates read" ON public.ph_templates FOR SELECT TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.view')) OR (select public.has_permission((select auth.uid()),'page.ph.admin')));
CREATE POLICY "ph templates insert" ON public.ph_templates FOR INSERT TO authenticated WITH CHECK (((select public.has_permission((select auth.uid()),'page.ph.quote')) AND status = 'candidata') OR (select public.has_permission((select auth.uid()),'page.ph.admin')));
CREATE POLICY "ph templates update" ON public.ph_templates FOR UPDATE TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.admin'))) WITH CHECK ((select public.has_permission((select auth.uid()),'page.ph.admin')));
CREATE POLICY "ph templates delete" ON public.ph_templates FOR DELETE TO authenticated USING ((select public.has_permission((select auth.uid()),'page.ph.admin')));

INSERT INTO public.ph_niveis (slug,nome,custo_hora,ordem) VALUES ('light','Light',135,1),('standard','Standard',135,2),('premium','Premium',135,3);

INSERT INTO public.ph_tecnologias (familia,nome,nivel_id,ordem)
SELECT v.familia, v.nome, n.id, v.ordem FROM (VALUES
 ('Infraestrutura','Windows Server','light',1),('Infraestrutura','Linux','standard',2),('Infraestrutura','Active Directory','light',3),('Infraestrutura','Hyper-V','standard',4),('Infraestrutura','VMware vSphere','premium',5),('Infraestrutura','Storage e Cluster','premium',6),
 ('Backup e DR','Veeam','standard',10),('Backup e DR','Azure Backup','standard',11),('Backup e DR','MSP360/CloudBerry','light',12),('Backup e DR','Replicação e Disaster Recovery','premium',13),
 ('Banco de Dados','SQL Server','standard',20),('Banco de Dados','PostgreSQL','standard',21),('Banco de Dados','MySQL/MariaDB','standard',22),('Banco de Dados','Oracle','premium',23),('Banco de Dados','Progress','premium',24),
 ('Segurança','FortiGate','standard',30),('Segurança','pfSense','standard',31),('Segurança','Sophos','standard',32),('Segurança','Antivírus Kaspersky/Bitdefender','light',33),('Segurança','VPN','light',34),('Segurança','Gestão de Vulnerabilidades','premium',35),
 ('Redes','Switches e Roteadores','standard',40),('Redes','Wireless','light',41),('Redes','VLAN e Segmentação','standard',42),('Redes','Balanceadores de Carga','premium',43),('Redes','Projetos de Rede','premium',44),
 ('Cloud','Microsoft 365','light',50),('Cloud','Microsoft Azure','standard',51),('Cloud','Azure Site Recovery','premium',52),('Cloud','Migrações para Cloud','premium',53),
 ('Monitoramento','Zabbix','standard',60),('Monitoramento','Grafana','standard',61),('Monitoramento','Capacity Planning','premium',62)
) AS v(familia,nome,nivel,ordem) JOIN public.ph_niveis n ON n.slug = v.nivel;

INSERT INTO public.ph_params (key,label,value,tipo,status,ordem) VALUES
 ('pct_gp_pacote','% GP — Pacote de Horas','0','percent','confirmado',1),
 ('pct_gp_consultoria','% GP — Consultoria pontual','20','percent','confirmado',2),
 ('custo_hora_gp','Custo da hora de GP (R$)','135','number','a_confirmar',3),
 ('rentabilidade_padrao_perc','Rentabilidade padrão da cotação','20','percent','confirmado',4),
 ('rentabilidade_piso_perc','Piso de rentabilidade (abaixo exige aprovação)','20','percent','confirmado',5),
 ('retencao_perc','Retenção','5','percent','confirmado',6),
 ('comissao_regra','Comissão fixa','""','text','decisao',7),
 ('irpj_csll_convencao','Convenção IR/CSLL','"padrao_site"','text','decisao',8),
 ('encargos_financeiros_perc','Encargos financeiros','0','percent','confirmado',9),
 ('produto_padrao','Produto fiscal padrão','"PH"','text','confirmado',10),
 ('municipio_padrao','Município de faturamento padrão','"Joinville"','text','confirmado',11),
 ('validade_proposta_dias','Validade da proposta (dias)','30','number','confirmado',12),
 ('validade_horas_meses','Validade das horas (meses)','null','number','a_confirmar',13),
 ('proposta_cidade','Cidade da proposta','"Joinville"','text','confirmado',14),
 ('proposta_pacote_titulo','Pacote — título','"Pacote de Horas {nivel} ({horas} horas)"','text','a_confirmar',20),
 ('proposta_pacote_descricao','Pacote — descrição','""','text','a_confirmar',21),
 ('proposta_pacote_fora_escopo','Pacote — fora do escopo','""','text','a_confirmar',22),
 ('proposta_consultoria_titulo','Consultoria — título','"Consultoria pontual ({horas} horas)"','text','a_confirmar',23),
 ('proposta_consultoria_descricao','Consultoria — descrição','""','text','a_confirmar',24),
 ('proposta_consultoria_fora_escopo','Consultoria — fora do escopo','""','text','a_confirmar',25);