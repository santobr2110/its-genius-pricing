// Modelo único da proposta do Pacote de Horas: alimenta prévia, PDF e Word. GP nunca entra no modelo.
import type { CarrinhoPh } from "./carrinho";
import type { Modalidade, PhParams } from "./calc";
import { demonstrativoCliente, type DemonstrativoCliente } from "@/lib/pricing/demonstrativoCliente";
import { parcelasDeLinhas } from "@/lib/pricing/reformaTributaria";

export const A_CONFIRMAR = "[A CONFIRMAR]";
export interface ItemPropostaPacote { nivel: string; horas: number; tecnologias: string[]; total: number; valorHora: number }
export interface FasePropostaConsultoria { fase: string; atividades: { atividade: string; tecnologia: string; horas: number; observacao?: string }[]; horas: number }
export interface ModeloPropostaPh {
  layoutVersao: number; modalidade: Modalidade; codigo: string; cliente: string; data: string; cidade: string; validadeDias: number;
  validadeHoras: string; titulo: string; descricao: string; foraEscopo: string;
  pacotes: ItemPropostaPacote[]; fases: FasePropostaConsultoria[]; horasTotal: number; total: number;
  tributos: { pisPerc: number; cofinsPerc: number; issPerc: number } | null;
  /** Dados da tela de proposta (ausentes em emissões antigas). */
  contato?: string; email?: string; condicoesPagamento?: string; observacoes?: string; versao?: number | null;
  consultor?: string; salesforce?: string; conteudoTemplate?: Record<string, string>; demonstrativo?: DemonstrativoCliente;
}

const txt = (v: unknown) => (typeof v === "string" && v.trim() ? v : A_CONFIRMAR);
const preencher = (t: string, m: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k) => m[k] ?? `{${k}}`);

export function montarModeloPropostaPh(opts: {
  carrinho: CarrinhoPh; modalidade: Modalidade; params: PhParams; textos: Record<string, unknown>;
  codigo: string; cliente: string; hoje?: Date; atividadesObs?: Record<string, string | undefined>;
  contato?: string; email?: string; condicoesPagamento?: string; observacoes?: string; validadeDias?: number; versao?: number | null;
  consultor?: string; salesforce?: string;
}): ModeloPropostaPh {
  const { carrinho: c, modalidade, params, textos } = opts;
  const ok = c.itens.filter((i) => !i.erros.length);
  const horasTotal = ok.reduce((s, i) => s + i.entrada.horas, 0);
  const niveis = Array.from(new Set(ok.map((i) => i.entrada.nivelNome))).join(", ");
  const tecs = Array.from(new Set(ok.flatMap((i) => i.entrada.tecnologias))).join(", ");
  const ph = { horas: horasTotal.toLocaleString("pt-BR"), nivel: niveis, tecnologias: tecs };
  const pre = modalidade === "pacote" ? "proposta_pacote_" : "proposta_consultoria_";
  const fases: FasePropostaConsultoria[] = [];
  if (modalidade === "consultoria") for (const i of ok) {
    const nome = i.entrada.fase || "—";
    let f = fases.find((x) => x.fase === nome);
    if (!f) { f = { fase: nome, atividades: [], horas: 0 }; fases.push(f); }
    f.atividades.push({ atividade: i.entrada.rotulo, tecnologia: i.entrada.tecnologias[0] ?? "", horas: i.entrada.horas, observacao: opts.atividadesObs?.[i.entrada.itemId] });
    f.horas += i.entrada.horas;
  }
  const t0 = ok[0]?.fixos;
  return {
    layoutVersao: 2, modalidade, codigo: opts.codigo, cliente: opts.cliente || A_CONFIRMAR,
    consultor: opts.consultor, salesforce: opts.salesforce,
    conteudoTemplate: Object.fromEntries(Object.entries(textos).filter(([k, v]) => (k.startsWith("proposta_") || k === "produto_padrao") && typeof v === "string").map(([k, v]) => [k, String(v)])),
    demonstrativo: demonstrativoCliente(parcelasDeLinhas(ok)),
    data: (opts.hoje ?? new Date()).toISOString().slice(0, 10), cidade: params.cidade, validadeDias: opts.validadeDias ?? params.validadeDias,
    contato: opts.contato || undefined, email: opts.email || undefined, condicoesPagamento: opts.condicoesPagamento || undefined, observacoes: opts.observacoes || undefined, versao: opts.versao ?? null,
    validadeHoras: params.validadeHorasMeses ? `${params.validadeHorasMeses} meses` : A_CONFIRMAR,
    titulo: preencher(txt(textos[`${pre}titulo`]), ph), descricao: preencher(txt(textos[`${pre}descricao`]), ph), foraEscopo: txt(textos[`${pre}fora_escopo`]),
    pacotes: modalidade === "pacote" ? ok.map((i) => ({ nivel: i.entrada.nivelNome, horas: i.entrada.horas, tecnologias: i.entrada.tecnologias, total: i.precoFinal, valorHora: i.precoHora })) : [],
    fases, horasTotal, total: c.precoFinalTotal,
    tributos: t0 ? { pisPerc: t0.pisPerc, cofinsPerc: t0.cofinsPerc, issPerc: t0.issPerc } : null,
  };
}

export function dataExtenso(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}
