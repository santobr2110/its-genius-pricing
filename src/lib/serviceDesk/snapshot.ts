import type { CascataPercs } from "@/lib/pricing/cascata";
import type { RotinaCatalogo } from "./rotinas";
import type { BlocoCusto, GatesCalcSd, PerfilSdCalc, SiteCalcSd } from "./calculo";

// Congelamento da cotação do Smart Service Desk (padrão do Pacote de Horas). Puro.

export interface ConfigCalcSd { municipio: string; rentabilidadePerc: number; encFinancPerc: number; descontoTotalPerc: number }
export interface ResultadoCongeladoSd { custoTotal: number; precoVenda: number; margem: number; blocos: BlocoCusto[] }

export interface SnapshotSd<G extends GatesCalcSd = GatesCalcSd, S extends SiteCalcSd = SiteCalcSd, C extends ConfigCalcSd = ConfigCalcSd> {
  versao: number; congeladoEm: string; congeladoPor: string;
  gates: G; sites: S[]; config: C;
  params: Record<string, unknown>;
  perfis: { papel: string; salario_base: number }[];
  rotinas: RotinaCatalogo[];
  percs: CascataPercs;
  resultado: ResultadoCongeladoSd;
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export function congelarSd<G extends GatesCalcSd, S extends SiteCalcSd, C extends ConfigCalcSd>(a: {
  gates: G; sites: S[]; config: C; params: Record<string, unknown>; perfis: PerfilSdCalc[]; rotinas: RotinaCatalogo[];
  percs: CascataPercs; resultado: ResultadoCongeladoSd; usuario: string; versaoAnterior?: number; agora?: Date;
}): SnapshotSd<G, S, C> {
  // Só o perfil padrão ativo de cada papel entra no cálculo.
  const perfis = a.perfis.filter((p) => p.padrao !== false && p.ativo !== false).map((p) => ({ papel: p.papel, salario_base: p.salario_base }));
  return {
    versao: (a.versaoAnterior ?? 0) + 1, congeladoEm: (a.agora ?? new Date()).toISOString(), congeladoPor: a.usuario,
    gates: clone(a.gates), sites: clone(a.sites), config: clone(a.config), params: clone(a.params), perfis: clone(perfis),
    rotinas: clone(a.rotinas), percs: clone(a.percs), resultado: clone(a.resultado),
  };
}

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const ordenar = (o: Record<string, unknown>) => Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]]));

/** A cotação aberta ainda é exatamente a congelada? */
export function mesmaCotacaoSd(s: SnapshotSd, gates: GatesCalcSd, sites: SiteCalcSd[], config: ConfigCalcSd): boolean {
  const g = (x: GatesCalcSd) => ordenar(x as unknown as Record<string, unknown>);
  const st = (x: SiteCalcSd[]) => x.map((i) => ({ nome: i.nome, volumeDiurno: i.volumeDiurno, volumeNoturno: i.volumeNoturno }));
  const c = (x: ConfigCalcSd) => ({ municipio: x.municipio, rentabilidadePerc: x.rentabilidadePerc, encFinancPerc: x.encFinancPerc, descontoTotalPerc: x.descontoTotalPerc ?? 0 });
  return igual(g(s.gates), g(gates)) && igual(st(s.sites), st(sites)) && igual(c(s.config), c(config));
}

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (v: unknown) => (typeof v === "number" ? v.toLocaleString("pt-BR", { maximumFractionDigits: 6 }) : v === undefined ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));
const ROTULO_PAPEL: Record<string, string> = { N1: "N1 Júnior", N2: "N2 Pleno", Campo: "Campo" };

/** Parâmetros do cálculo que mudaram desde o congelamento — frases para a tela. Rótulos, status e ordem não contam. */
export function diferencasParametrosSd(s: SnapshotSd, paramsVivos: Record<string, unknown>, perfisVivos: PerfilSdCalc[], rotinasVivas?: RotinaCatalogo[]): string[] {
  const out: string[] = [];
  const chaves = Array.from(new Set([...Object.keys(s.params), ...Object.keys(paramsVivos)])).sort();
  for (const k of chaves) if (!igual(s.params[k], paramsVivos[k])) out.push(`${k}: ${fmt(s.params[k])} → ${fmt(paramsVivos[k])}`);
  const vivos = perfisVivos.filter((p) => p.padrao !== false && p.ativo !== false);
  const papeis = Array.from(new Set([...s.perfis.map((p) => p.papel), ...vivos.map((p) => p.papel)]));
  for (const papel of papeis) {
    const a = s.perfis.find((p) => p.papel === papel)?.salario_base, b = vivos.find((p) => p.papel === papel)?.salario_base;
    if (a !== b) out.push(`salário ${ROTULO_PAPEL[papel] ?? papel}: ${a == null ? "—" : brl(a)} → ${b == null ? "—" : brl(b)}`);
  }
  if (rotinasVivas) {
    const chave = (r: RotinaCatalogo) => `${r.nome}|${r.pacote}|${r.chamadosEquivMes}|${r.execucao}|${r.automatizada}|${r.ativa}`;
    const a = s.rotinas.map(chave).sort(), b = rotinasVivas.map(chave).sort();
    if (!igual(a, b)) out.push("catálogo de rotinas preventivas alterado");
  }
  return out;
}
