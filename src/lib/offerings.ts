/**
 * Catálogo estático de Grupos e Ofertas da Business Unit IT Solutions.
 *
 * Estrutura hierárquica usada em todo o sistema:
 *   Business Unit → Grupo → Oferta → Página/Recurso
 *
 * Cada Oferta tem seu próprio namespace (`group/offering`) usado para
 * isolar dados (localStorage, user_app_state, pricing_presets, etc.) e
 * chaves de permissão.
 */

export type GroupSlug = "ito" | "datacenter" | "cloud" | "observabilidade";

export interface OfferingDef {
  slug: string;
  name: string;
  status: "active" | "coming_soon";
  routePrefix: string;
  /** Rotas que pertencem a esta oferta (exatas). */
  routes: string[];
}

export interface GroupDef {
  slug: GroupSlug;
  name: string;
  status: "active" | "coming_soon";
  /** Rota direta do grupo quando não há seleção de oferta. */
  route: string;
  offerings: OfferingDef[];
}

export const GROUPS: GroupDef[] = [
  {
    slug: "ito",
    name: "ITO",
    status: "active",
    route: "/ito",
    offerings: [
      {
        slug: "smart-ito",
        name: "Smart ITO",
        status: "active",
        routePrefix: "/ito",
        routes: [
          "/ito",
          "/detalhamento",
          "/equipe-n1",
          "/equipe-n2",
          "/equipe-n3",
          "/financeiro",
          "/taxas-demanda",
          "/niveis-observabilidade",
          "/precificacoes",
          "/gestao-ti",
          "/relatorio-demanda",
          "/resumo-cotacao",
          "/perfis-parametros",
        ],
      },
      {
        slug: "profissionais-alocados",
        name: "BodyShop - Alocação de Profissionais",
        status: "active",
        routePrefix: "/profissionais-alocados",
        routes: ["/profissionais-alocados"],
      },
      {
        slug: "pacote-horas",
        name: "Pacote de Horas",
        status: "active",
        routePrefix: "/pacote-horas",
        routes: ["/pacote-horas"],
      },
      {
        slug: "smart-service-desk",
        name: "Smart Service Desk",
        status: "active",
        routePrefix: "/smart-service-desk",
        routes: ["/smart-service-desk"],
      },
      {
        slug: "smart-flow-backup",
        name: "Smart Flow · Gestão de Backup",
        status: "active",
        routePrefix: "/smart-flow-backup",
        routes: ["/smart-flow-backup"],
      },
    ],
  },
  { slug: "datacenter",     name: "Datacenter",     status: "coming_soon", route: "/datacenter",     offerings: [] },
  { slug: "cloud",          name: "Cloud",          status: "coming_soon", route: "/cloud",          offerings: [] },
  { slug: "observabilidade",name: "Observabilidade",status: "coming_soon", route: "/observabilidade",offerings: [
    {
      slug: "treinamento",
      name: "Treinamento",
      status: "active",
      routePrefix: "/observabilidade/treinamento",
      routes: ["/observabilidade/treinamento"],
    },
    {
      slug: "subscricoes-zabbix",
      name: "Subscrições Zabbix",
      status: "active",
      routePrefix: "/observabilidade/subscricoes-zabbix",
      routes: ["/observabilidade/subscricoes-zabbix"],
    },
    {
      slug: "consultivo-sre",
      name: "Pacotes Consultivos Zabbix SRE",
      status: "active",
      routePrefix: "/observabilidade/consultivo-sre",
      routes: ["/observabilidade/consultivo-sre"],
    },
  ] },
];

export function findGroup(slug: string): GroupDef | undefined {
  return GROUPS.find((g) => g.slug === slug);
}

export function findOffering(groupSlug: string, offeringSlug: string): OfferingDef | undefined {
  return findGroup(groupSlug)?.offerings.find((o) => o.slug === offeringSlug);
}

/** Resolve grupo/oferta ativos a partir do pathname atual. */
export function resolveContextFromPath(pathname: string): { group: GroupSlug | null; offering: string | null } {
  for (const g of GROUPS) {
    for (const o of g.offerings) {
      if (o.routes.includes(pathname) || pathname.startsWith(o.routePrefix + "/")) {
        return { group: g.slug, offering: o.slug };
      }
    }
    if (pathname === g.route) return { group: g.slug, offering: null };
  }
  return { group: null, offering: null };
}

// ---------- Namespacing de dados ----------

/** Prefixo aplicado a chaves de persistência (localStorage, user_app_state, app_defaults). */
export function dataNamespace(groupSlug: string, offeringSlug: string): string {
  return `${groupSlug}.${offeringSlug}.`;
}

/** Namespace padrão para o Smart ITO (única oferta hoje). */
export const SMART_ITO_NS = dataNamespace("ito", "smart-ito");

// ---------- Chaves de permissão ----------

export function groupAccessKey(group: string): string {
  return `group.${group}.access`;
}

export function offeringAccessKey(group: string, offering: string): string {
  return `offering.${group}.${offering}.access`;
}

/** Todas as chaves de acesso a Grupos (para gating do Hub e BU menu). */
export const GROUP_ACCESS_KEYS: Record<GroupSlug, string> = {
  ito: groupAccessKey("ito"),
  datacenter: groupAccessKey("datacenter"),
  cloud: groupAccessKey("cloud"),
  observabilidade: groupAccessKey("observabilidade"),
};

export const SMART_ITO_ACCESS_KEY = offeringAccessKey("ito", "smart-ito");
export const PACOTE_HORAS_ACCESS_KEY = offeringAccessKey("ito", "pacote-horas");
export const SMART_SERVICE_DESK_NS = dataNamespace("ito", "smart-service-desk");
/** Simetria apenas: o gate do Smart Service Desk é page.sd.view. */
export const SMART_SERVICE_DESK_ACCESS_KEY = offeringAccessKey("ito", "smart-service-desk");
/** Smart Flow · Gestão de Backup: modalidade do Flow com tela própria (não é 6ª oferta ITO). */
export const SMART_FLOW_BACKUP_NS = dataNamespace("ito", "smart-flow-backup");
export const SMART_FLOW_BACKUP_ACCESS_KEY = offeringAccessKey("ito", "smart-flow-backup");
/** Gate do Smart Flow · Gestão de Backup: permissão própria page.bkp.view. */
export const SMART_FLOW_BACKUP_GATE = "page.bkp.view";
export const BODYSHOP_ACCESS_KEY = offeringAccessKey("ito", "bodyshop");
export const TREINAMENTO_ACCESS_KEY = offeringAccessKey("observabilidade", "treinamento");
/** Gate do Treinamento (Fase 5): permissão própria page.trn.view. */
export const TREINAMENTO_PROVISORIO_GATE = "page.trn.view";
export const PROFISSIONAIS_ALOCADOS_ACCESS_KEY = offeringAccessKey("ito", "profissionais-alocados");
export const ZABBIX_ACCESS_KEY = offeringAccessKey("observabilidade", "subscricoes-zabbix");
/** Gate das Subscrições Zabbix: permissão própria page.zbx.view. */
export const ZABBIX_GATE = "page.zbx.view";

export const CONSULTIVO_SRE_ACCESS_KEY = offeringAccessKey("observabilidade", "consultivo-sre");
/** Gate dos Pacotes Consultivos SRE: permissão própria page.sre.view. */
export const CONSULTIVO_SRE_GATE = "page.sre.view";
