// Modelo de dados e helpers puros do Pacote de Horas (ITO).
import { parseComissao } from "@/lib/treinamento/calc";
import type { StatusParam } from "@/lib/treinamento/types";

export interface PhNivel { id: string; slug: string; nome: string; custo_hora: number; ordem: number; a_confirmar: boolean }
export interface PhTecnologia { id: string; familia: string; nome: string; nivel_id: string; ativo: boolean; ordem: number; a_confirmar: boolean }
export interface PhParam { key: string; label: string; value: unknown; tipo: "number" | "percent" | "boolean" | "text"; status: StatusParam; descricao: string | null; ordem: number }
export type Modalidade = "pacote" | "consultoria";
export type StatusTemplate = "candidata" | "publicado" | "arquivado";
export interface EstruturaTemplate { linhas?: { nivelId: string; horas: number; tecnologiaIds: string[] }[]; atividades?: { fase: string; atividade: string; tecnologiaId: string; horas: number; observacao?: string }[] }
export interface PhTemplate {
  id: string; nome: string; modalidade: Modalidade; nivel_id: string | null; horas_padrao: number | null;
  estrutura: EstruturaTemplate; conteudo: Record<string, string>; origem_cotacao_id: string | null; status: StatusTemplate; ativo: boolean; created_at: string;
}

export interface PhParams {
  pctGpPacote: number; pctGpConsultoria: number; custoHoraGp: number;
  rentabilidadePadraoPerc: number; rentabilidadePisoPerc: number; retencaoPerc: number; comissaoFixaPerc: number | null;
  irpjCsllConvencao: string; encFinancPerc: number; produtoPadrao: string; municipioPadrao: string;
  validadeDias: number; validadeHorasMeses: number | null; cidade: string;
}

export function paramsFromRows(rows: { key: string; value: unknown }[]): PhParams {
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const ok = (k: string) => m.has(k) && m.get(k) !== null && String(m.get(k)).trim() !== "" && Number.isFinite(Number(m.get(k)));
  const n = (k: string, d: number) => (ok(k) ? Number(m.get(k)) : d);
  const s = (k: string, d: string) => (typeof m.get(k) === "string" && (m.get(k) as string).trim() !== "" ? (m.get(k) as string) : d);
  return {
    pctGpPacote: n("pct_gp_pacote", 0), pctGpConsultoria: n("pct_gp_consultoria", 20), custoHoraGp: n("custo_hora_gp", 135),
    rentabilidadePadraoPerc: n("rentabilidade_padrao_perc", 20), rentabilidadePisoPerc: n("rentabilidade_piso_perc", 20),
    retencaoPerc: n("retencao_perc", 5), comissaoFixaPerc: parseComissao(m.get("comissao_regra")),
    irpjCsllConvencao: s("irpj_csll_convencao", "padrao_site"), encFinancPerc: n("encargos_financeiros_perc", 0),
    produtoPadrao: s("produto_padrao", "PH"), municipioPadrao: s("municipio_padrao", "Joinville"),
    validadeDias: n("validade_proposta_dias", 30), validadeHorasMeses: ok("validade_horas_meses") ? Number(m.get("validade_horas_meses")) : null,
    cidade: s("proposta_cidade", "Joinville"),
  };
}

/** Tecnologias permitidas para um nível: nível da tecnologia ≤ nível escolhido (pela ordem). */
export function tecnologiasDoNivel(nivelId: string, niveis: PhNivel[], tecs: PhTecnologia[]): PhTecnologia[] {
  const ordem = new Map(niveis.map((n) => [n.id, n.ordem]));
  const max = ordem.get(nivelId) ?? -Infinity;
  return tecs.filter((t) => t.ativo && (ordem.get(t.nivel_id) ?? Infinity) <= max);
}

/** Tecnologias incluídas num pacote: exatamente as vinculadas ao nível no cadastro (o vendedor não escolhe). */
export const tecnologiasIncluidas = (nivelId: string, tecs: PhTecnologia[]): PhTecnologia[] =>
  tecs.filter((t) => t.ativo && t.nivel_id === nivelId).sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));

export interface PendenciaPh { origem: "nivel" | "tecnologia" | "parametro"; titulo: string; detalhe: string }
const PEND: StatusParam[] = ["simulado", "a_confirmar"];
export function listarPendenciasPh(niveis: PhNivel[], tecs: PhTecnologia[], params: PhParam[]): PendenciaPh[] {
  const out: PendenciaPh[] = [];
  for (const n of niveis) if (n.a_confirmar) out.push({ origem: "nivel", titulo: n.nome, detalhe: "Custo-hora a confirmar" });
  for (const t of tecs) if (t.a_confirmar) out.push({ origem: "tecnologia", titulo: t.nome, detalhe: `${t.familia} · nível a confirmar` });
  for (const p of params) if (PEND.includes(p.status)) out.push({ origem: "parametro", titulo: p.label, detalhe: p.status === "simulado" ? "Simulado" : "A confirmar" });
  return out;
}
