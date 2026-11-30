CREATE TABLE public.sd_params (
  key text PRIMARY KEY,
  label text NOT NULL,
  descricao text,
  tipo text NOT NULL DEFAULT 'numero' CHECK (tipo IN ('numero','percentual','moeda','minutos','segundos','inteiro','json')),
  grupo text NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'confirmado' CHECK (status IN ('confirmado','a_confirmar')),
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE ON public.sd_params TO authenticated;
GRANT ALL ON public.sd_params TO service_role;
ALTER TABLE public.sd_params ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sd params read" ON public.sd_params FOR SELECT TO authenticated USING (true);
CREATE POLICY "sd params insert" ON public.sd_params FOR INSERT TO authenticated WITH CHECK ((select public.has_permission((select auth.uid()),'page.sd.admin')));
CREATE POLICY "sd params update" ON public.sd_params FOR UPDATE TO authenticated USING ((select public.has_permission((select auth.uid()),'page.sd.admin'))) WITH CHECK ((select public.has_permission((select auth.uid()),'page.sd.admin')));
CREATE TRIGGER sd_params_touch BEFORE UPDATE ON public.sd_params FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.sd_perfis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  papel text NOT NULL CHECK (papel IN ('N1','N2','Campo','CampoEspecialista','Lider','Gestor')),
  senioridade text NOT NULL CHECK (senioridade IN ('Junior','Pleno','Senior','Especialista')),
  salario_base numeric NOT NULL,
  padrao boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'confirmado' CHECK (status IN ('confirmado','a_confirmar')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  UNIQUE (papel, senioridade)
);
CREATE UNIQUE INDEX sd_perfis_um_padrao ON public.sd_perfis (papel) WHERE padrao;
GRANT SELECT, INSERT, UPDATE ON public.sd_perfis TO authenticated;
GRANT ALL ON public.sd_perfis TO service_role;
ALTER TABLE public.sd_perfis ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sd perfis read" ON public.sd_perfis FOR SELECT TO authenticated USING (true);
CREATE POLICY "sd perfis insert" ON public.sd_perfis FOR INSERT TO authenticated WITH CHECK ((select public.has_permission((select auth.uid()),'page.sd.admin')));
CREATE POLICY "sd perfis update" ON public.sd_perfis FOR UPDATE TO authenticated USING ((select public.has_permission((select auth.uid()),'page.sd.admin'))) WITH CHECK ((select public.has_permission((select auth.uid()),'page.sd.admin')));
CREATE TRIGGER sd_perfis_touch BEFORE UPDATE ON public.sd_perfis FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.sd_rotinas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  pacote text NOT NULL CHECK (pacote IN ('Base','Avancado')),
  frequencia text NOT NULL CHECK (frequencia IN ('Semanal','Quinzenal','Mensal','Trimestral','Semestral')),
  chamados_equiv_mes numeric NOT NULL,
  execucao text NOT NULL DEFAULT 'remoto' CHECK (execucao IN ('remoto','field')),
  automatizada boolean NOT NULL DEFAULT false,
  ativa boolean NOT NULL DEFAULT true,
  ordem integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, INSERT, UPDATE ON public.sd_rotinas TO authenticated;
GRANT ALL ON public.sd_rotinas TO service_role;
ALTER TABLE public.sd_rotinas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sd rotinas read" ON public.sd_rotinas FOR SELECT TO authenticated USING (true);
CREATE POLICY "sd rotinas insert" ON public.sd_rotinas FOR INSERT TO authenticated WITH CHECK ((select public.has_permission((select auth.uid()),'page.sd.admin')));
CREATE POLICY "sd rotinas update" ON public.sd_rotinas FOR UPDATE TO authenticated USING ((select public.has_permission((select auth.uid()),'page.sd.admin'))) WITH CHECK ((select public.has_permission((select auth.uid()),'page.sd.admin')));
CREATE TRIGGER sd_rotinas_touch BEFORE UPDATE ON public.sd_rotinas FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

INSERT INTO public.sd_params (key,label,tipo,grupo,ordem,value,status,descricao) VALUES
('operacao.diasUteis','Dias úteis por mês','inteiro','operacao',1,'22','confirmado',NULL),
('operacao.horasTurno','Horas por turno','numero','operacao',2,'8','confirmado',NULL),
('operacao.horasNoturnas','Horas noturnas por dia','numero','operacao',3,'8','confirmado',NULL),
('operacao.diasCorridos','Dias corridos por mês','inteiro','operacao',4,'30','confirmado',NULL),
('operacao.ocupacao','Ocupação alvo do analista','percentual','operacao',5,'0.75','a_confirmar','Fração do turno efetivamente em tratamento de chamado. Com AHT de 15 min, 75% dá 528 chamados/mês por FTE (24/dia), contra 27/dia observados na operação. Recalibrar com média sustentada de 3 meses.'),
('operacao.ahtMinutos','Tempo médio de tratamento por chamado','minutos','operacao',6,'15','a_confirmar',NULL),
('operacao.fatorPenalizacaoSemidedicado','Fator de penalização do regime Semidedicado','numero','operacao',7,'1.3','a_confirmar','Perda de produtividade ao operar no ITSM do cliente sem integração: fila fragmentada e apuração manual. Premissa declarada, sem caso real para calibrar.'),
('n1.adicionalNoturno','Adicional noturno','percentual','n1',1,'0.4','a_confirmar','Aplicado sobre o salário integral das posições de turno noturno. Em escala 12x36 só 22h–05h é hora noturna legal; com os 20% da CLT mais hora reduzida, o efeito sobre o turno inteiro fica perto de 22%. Confirmar com RH e Jurídico contra a CCT aplicável.'),
('n1.encargos','Encargos sobre salário','percentual','n1',2,'0.66','a_confirmar','Planilha usa 0,66; o padrão do projeto para perfil N2 é 0,62. Reconciliar.'),
('n1.beneficios','Benefícios por posição','moeda','n1',3,'1381.52','confirmado',NULL),
('n1.gestaoSupervisao','Gestão e supervisão da operação','percentual','n1',4,'0.05','confirmado',NULL),
('n1.equipamentos','Equipamentos e licenças por posição','moeda','n1',5,'350','confirmado',NULL),
('n2.encargos','Encargos sobre salário','percentual','n2',1,'0.66','confirmado',NULL),
('n2.beneficios','Benefícios por posição','moeda','n2',2,'1381.52','confirmado',NULL),
('n2.gestaoSupervisao','Gestão e supervisão da operação','percentual','n2',3,'0.05','confirmado',NULL),
('n2.equipamentos','Equipamentos e licenças por posição','moeda','n2',4,'350','confirmado',NULL),
('n2.capacidadeChamadosMes','Capacidade de chamados/mês por analista N2','inteiro','n2',5,'300','confirmado',NULL),
('campo.adicionalNoturno','Adicional noturno','percentual','campo',1,'0.4','confirmado',NULL),
('campo.encargos','Encargos sobre salário','percentual','campo',2,'0.66','confirmado',NULL),
('campo.beneficios','Benefícios por posição','moeda','campo',3,'1381.52','confirmado',NULL),
('campo.gestaoSupervisao','Gestão e supervisão da operação','percentual','campo',4,'0.05','confirmado',NULL),
('campo.equipamentos','Equipamentos e licenças por posição','moeda','campo',5,'350','confirmado',NULL),
('campo.capacidadeChamadosMes','Capacidade de chamados/mês por técnico de campo','inteiro','campo',6,'100','confirmado',NULL),
('sla.tmeAlvoSegundos','Tempo médio de espera alvo','segundos','sla',1,'40','confirmado','Único indicador de SLA que entra no dimensionamento (Erlang C).'),
('sla.picoVarejo','Concentração no pico — Varejo','percentual','sla',2,'0.40','confirmado','Concentração de chamados na hora de pico; usada no dimensionamento conforme o tipo de operação.'),
('sla.picoIndustria','Concentração no pico — Indústria','percentual','sla',3,'0.35','confirmado','Concentração de chamados na hora de pico; usada no dimensionamento conforme o tipo de operação.'),
('sla.picoServicos','Concentração no pico — Serviços','percentual','sla',4,'0.25','confirmado','Concentração de chamados na hora de pico; usada no dimensionamento conforme o tipo de operação.'),
('sla.fcrMin','Resolução no primeiro contato','percentual','sla',5,'0.90','confirmado','Compromisso reportado ao cliente; não entra no dimensionamento.'),
('sla.abandonoMax','Taxa de abandono','percentual','sla',6,'0.05','confirmado','Compromisso reportado ao cliente; não entra no dimensionamento.'),
('sla.tmaMinMinutos','Tempo médio de atendimento — mínimo','minutos','sla',7,'5','confirmado','Compromisso reportado ao cliente; não entra no dimensionamento.'),
('sla.tmaMaxMinutos','Tempo médio de atendimento — máximo','minutos','sla',8,'8','confirmado','Compromisso reportado ao cliente; não entra no dimensionamento.'),
('sla.reaberturaMax','Taxa de reabertura','percentual','sla',9,'0.05','confirmado','Compromisso reportado ao cliente; não entra no dimensionamento.'),
('sla.criticosNoPrazoMin','Chamados críticos no prazo','percentual','sla',10,'0.95','confirmado','Compromisso reportado ao cliente; não entra no dimensionamento.'),
('sla.satisfacaoMin','Satisfação do usuário','percentual','sla',11,'0.90','confirmado','Compromisso reportado ao cliente; não entra no dimensionamento.'),
('endpoint.faixas','Faixas marginais de preço por ativo','json','endpoint',1,'[]','a_confirmar','Faixas contíguas de/até com valor por ativo. Cadastro sem efeito no preço até a SD4.'),
('endpoint.pisoMensal','Piso mensal da ferramenta de endpoint','moeda','endpoint',2,'0','a_confirmar',NULL),
('contrato.horasGestao','Horas/mês de gestão do contrato','numero','contrato',1,'8','confirmado',NULL),
('contrato.horasRelatorio','Horas/mês de relatório e reuniões','numero','contrato',2,'6','confirmado',NULL),
('contrato.licencaItsm','Licença base de ITSM por contrato','moeda','contrato',3,'200','confirmado',NULL),
('contrato.pisoComercial','Preço mínimo mensal de contrato (0 desativa)','moeda','contrato',4,'0','a_confirmar',NULL),
('contrato.bandaVolumePerc','Banda de variação de volume','percentual','contrato',5,'0.15','a_confirmar',NULL),
('contrato.bandaMesesApuracao','Meses da média móvel de apuração','inteiro','contrato',6,'3','a_confirmar',NULL),
('contrato.bandaMesesGatilho','Meses consecutivos fora da banda para revisão','inteiro','contrato',7,'3','a_confirmar',NULL),
('perfil.bilinguePerc','Adicional de perfil bilíngue','percentual','perfil',1,'0','a_confirmar','Aplicado sobre o salário base da posição marcada como bilíngue. Requisito mínimo B2 na tabela CEFR. Sem valor de referência próprio.'),
('financeiro.sigmaSemProdutoFiscal','Σ de encargos usado enquanto não há produto fiscal escolhido','percentual','financeiro',1,'43.27','confirmado','Equivale ao divisor 0,5673 da planilha (ROI 20%). Substituído assim que um produto fiscal é escolhido em Impostos & Markup.');

INSERT INTO public.sd_perfis (papel,senioridade,salario_base,padrao,ordem,status) VALUES
('N1','Junior',2500.00,true,1,'confirmado'),
('N1','Pleno',3221.73,false,2,'a_confirmar'),
('N2','Pleno',3221.73,true,3,'confirmado'),
('N2','Senior',4000.00,false,4,'a_confirmar'),
('Campo','Junior',2500.00,false,5,'a_confirmar'),
('Campo','Pleno',3221.73,true,6,'a_confirmar'),
('CampoEspecialista','Especialista',5500.00,true,7,'a_confirmar'),
('Lider','Senior',6000.00,true,8,'a_confirmar'),
('Gestor','Especialista',8000.00,true,9,'a_confirmar');

INSERT INTO public.sd_rotinas (ordem,nome,pacote,frequencia,chamados_equiv_mes,execucao) VALUES
(1,'Revisar inventário de hardwares e softwares','Base','Mensal',1,'remoto'),
(2,'Revisar lista de softwares homologados','Base','Mensal',1,'remoto'),
(3,'Organização do datacenter','Base','Mensal',1,'field'),
(4,'Revisar permissões de acesso físico ao datacenter','Base','Mensal',1,'field'),
(5,'Manutenção preventiva dos ativos','Base','Trimestral',0.3,'field'),
(6,'Revisar documentação do ambiente','Base','Semestral',0.2,'remoto'),
(7,'Análise da qualidade da rede sem fio','Avancado','Semanal',4,'field'),
(8,'Avaliar organização e identificação do cabeamento','Avancado','Semanal',4,'field'),
(9,'Revisar estoque de periféricos','Avancado','Quinzenal',2,'field'),
(10,'Revisão de vida útil dos equipamentos de usuários','Avancado','Mensal',1,'remoto'),
(11,'Análise da parte elétrica do datacenter','Avancado','Trimestral',0.3,'field'),
(12,'Acompanhamento dos vencimentos dos contratos','Avancado','Semestral',0.2,'remoto');