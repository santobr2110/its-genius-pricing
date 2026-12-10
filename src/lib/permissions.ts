export type PermissionKey =
  // Acesso a Grupos (Business Unit)
  | "group.ito.access"
  | "group.datacenter.access"
  | "group.cloud.access"
  | "group.observabilidade.access"
  // Acesso a Ofertas dentro dos Grupos
  | "offering.ito.smart-ito.access"
  | "offering.ito.pacote-horas.access"
  | "offering.ito.bodyshop.access"
  | "offering.ito.profissionais-alocados.access"
  // Páginas e ações da oferta Smart ITO (ITO)
  | "page.home"
  | "page.detalhamento"
  | "page.equipe_n1"
  | "page.equipe_n2"
  | "page.equipe_n3"
  | "page.financeiro"
  | "page.taxas_demanda"
  | "page.niveis_observabilidade"
  | "page.precificacoes"
  | "page.gestao_ti"
  | "page.relatorio_demanda"
  | "page.resumo_cotacao"
  | "page.escopo"
  // Permissão de escrita por página (somente leitura quando ausente)
  | "page.home.write"
  | "page.detalhamento.write"
  | "page.equipe_n1.write"
  | "page.equipe_n2.write"
  | "page.equipe_n3.write"
  | "page.financeiro.write"
  | "page.taxas_demanda.write"
  | "page.niveis_observabilidade.write"
  | "page.gestao_ti.write"
  | "page.escopo.write"
  | "pricing.edit"
  | "pricing.save_preset"
  | "pricing.delete_preset"
  | "params.save_defaults"
  | "pricing.export_pdf"
  | "teams.edit"
  | "financeiro.edit"
  | "smart_ito.catalogo.write"
  | "admin.users.manage"
  | "admin.roles.manage"
  // Profissionais Alocados — páginas
  | "page.prof.base_conhecimento"
  | "page.prof.financeiro"
  | "page.prof.selecao_manual"
  | "page.prof.selecao_ia"
  | "page.prof.cotacoes"
  // Profissionais Alocados — escrita
  | "page.prof.base_conhecimento.write"
  | "page.prof.financeiro.write"
  | "page.prof.selecao_manual.write"
  | "page.prof.selecao_ia.write"
  // Profissionais Alocados — ações
  | "prof.pricing.save"
  | "prof.pricing.delete"
  | "prof.pricing.export"
  // Observabilidade › Treinamento
  | "page.trn.view"
  | "page.trn.admin"
  | "page.trn.params"
  | "page.trn.quote"
  | "page.trn.proposal"
  | "page.trn.approve"
  // Observabilidade › Subscrições Zabbix
  | "page.zbx.view"
  | "page.zbx.quote"
  | "page.zbx.proposal"
  | "page.zbx.params"
  | "page.zbx.admin"
  | "page.zbx.approve"
  // ITO › Profissionais Alocados (BodyShop novo)
  | "page.prof.view"
  | "page.prof.admin"
  | "page.prof.params"
  | "page.prof.quote"
  | "page.prof.proposal"
  | "page.prof.approve"
  // Observabilidade › Pacotes Consultivos Zabbix SRE
  | "page.sre.view"
  | "page.sre.quote"
  | "page.sre.proposal"
  | "page.sre.params"
  | "page.sre.admin"
  | "page.sre.approve"
  | "page.ph.view"
  | "page.ph.quote"
  | "page.ph.proposal"
  | "page.ph.params"
  | "page.ph.admin"
  | "page.ph.approve"
  // ITO › Smart Service Desk
  | "page.sd.view"
  | "page.sd.quote"
  | "page.sd.proposal"
  | "page.sd.params"
  | "page.sd.admin"
  | "page.sd.approve"
  // ITO › Smart Flow · Gestão de Backup
  | "page.bkp.view"
  | "page.bkp.admin";

export interface PermissionDef {
  key: PermissionKey;
  label: string;
  group:
    | "Grupos (Business Unit)"
    | "Ofertas"
    | "ITO › Smart ITO › Páginas"
    | "ITO › Smart ITO › Precificação"
    | "ITO › Smart ITO › Equipes"
    | "ITO › Smart ITO › Financeiro"
    | "ITO › Profissionais Alocados"
    | "ITO › Pacote de Horas"
    | "ITO › Smart Service Desk"
    | "ITO › Smart Flow · Gestão de Backup"
    | "Administração"
    | "Observabilidade › Treinamento"
    | "Observabilidade › Subscrições Zabbix"
    | "Observabilidade › Pacotes Consultivos Zabbix SRE";
}

export const PERMISSIONS: PermissionDef[] = [
  { key: "group.ito.access",             label: "Acessar Grupo ITO",             group: "Grupos (Business Unit)" },
  { key: "group.datacenter.access",      label: "Acessar Grupo Datacenter",      group: "Grupos (Business Unit)" },
  { key: "group.cloud.access",           label: "Acessar Grupo Cloud",           group: "Grupos (Business Unit)" },
  { key: "group.observabilidade.access", label: "Acessar Grupo Observabilidade", group: "Grupos (Business Unit)" },
  { key: "offering.ito.smart-ito.access", label: "Acessar Oferta Smart ITO",     group: "Ofertas" },
  { key: "offering.ito.pacote-horas.access", label: "Acessar Oferta Pacote de Horas", group: "Ofertas" },
  { key: "offering.ito.bodyshop.access",     label: "Acessar Oferta Bodyshop",        group: "Ofertas" },
  { key: "offering.ito.profissionais-alocados.access", label: "Acessar Oferta BodyShop - Alocação de Profissionais", group: "Ofertas" },
  { key: "page.home",              label: "Início / calculadora",              group: "ITO › Smart ITO › Páginas" },
  { key: "page.detalhamento",      label: "Proposição",                        group: "ITO › Smart ITO › Páginas" },
  { key: "page.equipe_n1",         label: "Equipe N1",                         group: "ITO › Smart ITO › Páginas" },
  { key: "page.equipe_n2",         label: "Equipe N2",                         group: "ITO › Smart ITO › Páginas" },
  { key: "page.equipe_n3",         label: "Equipe N3",                         group: "ITO › Smart ITO › Páginas" },
  { key: "page.gestao_ti",         label: "Gestão de TI",                      group: "ITO › Smart ITO › Páginas" },
  { key: "page.financeiro",        label: "Financeiro",                        group: "ITO › Smart ITO › Páginas" },
  { key: "page.taxas_demanda",     label: "Métricas e Parâmetros",             group: "ITO › Smart ITO › Páginas" },
  { key: "page.niveis_observabilidade", label: "Níveis de Observabilidade", group: "ITO › Smart ITO › Páginas" },
  { key: "page.precificacoes",     label: "Precificações salvas",              group: "ITO › Smart ITO › Páginas" },
  { key: "page.relatorio_demanda", label: "Relatório de Demanda",              group: "ITO › Smart ITO › Páginas" },
  { key: "page.resumo_cotacao",    label: "Resumo de Cotação",                 group: "ITO › Smart ITO › Páginas" },
  { key: "page.escopo",            label: "Escopo da Proposição",              group: "ITO › Smart ITO › Páginas" },
  { key: "page.home.write",          label: "Editar Início / calculadora",      group: "ITO › Smart ITO › Páginas" },
  { key: "page.detalhamento.write",  label: "Editar Proposição",                group: "ITO › Smart ITO › Páginas" },
  { key: "page.equipe_n1.write",     label: "Editar Equipe N1",                 group: "ITO › Smart ITO › Páginas" },
  { key: "page.equipe_n2.write",     label: "Editar Equipe N2",                 group: "ITO › Smart ITO › Páginas" },
  { key: "page.equipe_n3.write",     label: "Editar Equipe N3",                 group: "ITO › Smart ITO › Páginas" },
  { key: "page.gestao_ti.write",     label: "Editar Gestão de TI",              group: "ITO › Smart ITO › Páginas" },
  { key: "page.financeiro.write",    label: "Editar Financeiro",                group: "ITO › Smart ITO › Páginas" },
  { key: "page.taxas_demanda.write", label: "Editar Métricas e Parâmetros",     group: "ITO › Smart ITO › Páginas" },
  { key: "page.niveis_observabilidade.write", label: "Editar Níveis de Observabilidade", group: "ITO › Smart ITO › Páginas" },
  { key: "page.escopo.write",        label: "Editar Escopo da Proposição",      group: "ITO › Smart ITO › Páginas" },
  { key: "pricing.edit",           label: "Editar parâmetros de precificação", group: "ITO › Smart ITO › Precificação" },
  { key: "pricing.save_preset",    label: "Salvar precificações",              group: "ITO › Smart ITO › Precificação" },
  { key: "pricing.delete_preset",  label: "Remover precificações salvas",      group: "ITO › Smart ITO › Precificação" },
  { key: "params.save_defaults",   label: "Salvar parâmetros padrão",          group: "ITO › Smart ITO › Precificação" },
  { key: "pricing.export_pdf",     label: "Exportar PDF / proposta",           group: "ITO › Smart ITO › Precificação" },
  { key: "teams.edit",             label: "Editar equipes N1/N2/N3",           group: "ITO › Smart ITO › Equipes" },
  { key: "financeiro.edit",        label: "Editar configurações financeiras",  group: "ITO › Smart ITO › Financeiro" },
  { key: "smart_ito.catalogo.write", label: "Editar catálogo central de rotinas e GMUDs", group: "ITO › Smart ITO › Precificação" },
  { key: "admin.users.manage", label: "Gerenciar usuários", group: "Administração" },
  { key: "admin.roles.manage", label: "Gerenciar perfis e permissões", group: "Administração" },
  { key: "page.prof.base_conhecimento",        label: "Base de Conhecimento",                   group: "ITO › Profissionais Alocados" },
  { key: "page.prof.base_conhecimento.write",  label: "Editar Base de Conhecimento",            group: "ITO › Profissionais Alocados" },
  { key: "page.prof.financeiro",               label: "Financeiro (Profissionais Alocados)",    group: "ITO › Profissionais Alocados" },
  { key: "page.prof.financeiro.write",         label: "Editar Financeiro (Profissionais)",     group: "ITO › Profissionais Alocados" },
  { key: "page.prof.selecao_manual",           label: "Seleção Manual",                         group: "ITO › Profissionais Alocados" },
  { key: "page.prof.selecao_manual.write",     label: "Editar Seleção Manual",                  group: "ITO › Profissionais Alocados" },
  { key: "page.prof.selecao_ia",               label: "Seleção com IA",                         group: "ITO › Profissionais Alocados" },
  { key: "page.prof.selecao_ia.write",         label: "Editar Seleção com IA",                  group: "ITO › Profissionais Alocados" },
  { key: "page.prof.cotacoes",                 label: "Cotações Salvas",                        group: "ITO › Profissionais Alocados" },
  { key: "prof.pricing.save",                  label: "Salvar cotações (Profissionais)",        group: "ITO › Profissionais Alocados" },
  { key: "prof.pricing.delete",                label: "Excluir cotações (Profissionais)",       group: "ITO › Profissionais Alocados" },
  { key: "prof.pricing.export",                label: "Exportar propostas (Profissionais)",     group: "ITO › Profissionais Alocados" },
  { key: "page.trn.view",  label: "Acessar Treinamento (cursos e parâmetros)", group: "Observabilidade › Treinamento" },
  { key: "page.trn.admin", label: "Administrar Treinamento (cursos, conteúdo, combos, parâmetros)", group: "Observabilidade › Treinamento" },
  { key: "page.trn.params", label: "Ver/editar convenção de IR/CSLL no configurador de Treinamento", group: "Observabilidade › Treinamento" },
  { key: "page.trn.quote", label: "Montar e salvar cotações de Treinamento", group: "Observabilidade › Treinamento" },
  { key: "page.trn.proposal", label: "Emitir proposta de Treinamento", group: "Observabilidade › Treinamento" },
  { key: "page.trn.approve", label: "Aprovar descontos de Treinamento fora da faixa", group: "Observabilidade › Treinamento" },
  { key: "page.zbx.view", label: "Acessar Subscrições Zabbix", group: "Observabilidade › Subscrições Zabbix" },
  { key: "page.zbx.quote", label: "Montar e salvar cotações de Subscrições Zabbix", group: "Observabilidade › Subscrições Zabbix" },
  { key: "page.zbx.proposal", label: "Emitir proposta de Subscrições Zabbix", group: "Observabilidade › Subscrições Zabbix" },
  { key: "page.zbx.params", label: "Ver/editar parâmetros financeiros de Subscrições Zabbix", group: "Observabilidade › Subscrições Zabbix" },
  { key: "page.zbx.admin", label: "Administrar Subscrições Zabbix (SKUs e parâmetros)", group: "Observabilidade › Subscrições Zabbix" },
  { key: "page.zbx.approve", label: "Aprovar descontos de Subscrições Zabbix fora da faixa", group: "Observabilidade › Subscrições Zabbix" },
  { key: "page.prof.view", label: "Acessar BodyShop (cargos e parâmetros)", group: "ITO › Profissionais Alocados" },
  { key: "page.prof.admin", label: "Administrar BodyShop (cargos, conteúdo, parâmetros)", group: "ITO › Profissionais Alocados" },
  { key: "page.prof.params", label: "Ver/editar convenção de IR/CSLL e parâmetros financeiros do BodyShop", group: "ITO › Profissionais Alocados" },
  { key: "page.prof.quote", label: "Montar e salvar cotações de BodyShop", group: "ITO › Profissionais Alocados" },
  { key: "page.prof.proposal", label: "Emitir proposta de BodyShop", group: "ITO › Profissionais Alocados" },
  { key: "page.prof.approve", label: "Aprovar descontos de BodyShop fora da faixa", group: "ITO › Profissionais Alocados" },
  { key: "page.sre.view", label: "Acessar Pacotes Consultivos Zabbix SRE", group: "Observabilidade › Pacotes Consultivos Zabbix SRE" },
  { key: "page.sre.quote", label: "Montar e salvar cotações de Pacotes Consultivos SRE", group: "Observabilidade › Pacotes Consultivos Zabbix SRE" },
  { key: "page.sre.proposal", label: "Emitir proposta de Pacotes Consultivos SRE", group: "Observabilidade › Pacotes Consultivos Zabbix SRE" },
  { key: "page.sre.params", label: "Ver/editar parâmetros financeiros e convenção de IR/CSLL do SRE", group: "Observabilidade › Pacotes Consultivos Zabbix SRE" },
  { key: "page.sre.admin", label: "Administrar pacotes, conteúdo, campanhas e parâmetros do SRE", group: "Observabilidade › Pacotes Consultivos Zabbix SRE" },
  { key: "page.sre.approve", label: "Aprovar descontos de Pacotes Consultivos SRE fora da faixa", group: "Observabilidade › Pacotes Consultivos Zabbix SRE" },
  { key: "page.ph.view", label: "Acessar Pacote de Horas", group: "ITO › Pacote de Horas" },
  { key: "page.ph.quote", label: "Montar e salvar cotações de Pacote de Horas", group: "ITO › Pacote de Horas" },
  { key: "page.ph.proposal", label: "Emitir proposta de Pacote de Horas", group: "ITO › Pacote de Horas" },
  { key: "page.ph.params", label: "Ver parâmetros financeiros do Pacote de Horas", group: "ITO › Pacote de Horas" },
  { key: "page.ph.admin", label: "Administrar níveis, tecnologias, conteúdo, templates e parâmetros do Pacote de Horas", group: "ITO › Pacote de Horas" },
  { key: "page.ph.approve", label: "Aprovar Pacote de Horas abaixo do piso", group: "ITO › Pacote de Horas" },
  { key: "page.sd.view", label: "Acessar Smart Service Desk", group: "ITO › Smart Service Desk" },
  { key: "page.sd.quote", label: "Montar e salvar cotações de Smart Service Desk", group: "ITO › Smart Service Desk" },
  { key: "page.sd.proposal", label: "Emitir proposta de Smart Service Desk", group: "ITO › Smart Service Desk" },
  { key: "page.sd.params", label: "Ver parâmetros e cadastros do Smart Service Desk", group: "ITO › Smart Service Desk" },
  { key: "page.sd.admin", label: "Administrar parâmetros, rotinas e catálogo do Smart Service Desk", group: "ITO › Smart Service Desk" },
  { key: "page.sd.approve", label: "Aprovar Smart Service Desk abaixo do piso", group: "ITO › Smart Service Desk" },
  { key: "page.bkp.view", label: "Acessar Smart Flow · Gestão de Backup", group: "ITO › Smart Flow · Gestão de Backup" },
  { key: "page.bkp.admin", label: "Administrar parâmetros e rotinas do Smart Flow · Gestão de Backup", group: "ITO › Smart Flow · Gestão de Backup" },
];

export const PERMISSION_GROUPS = Array.from(new Set(PERMISSIONS.map((p) => p.group)));