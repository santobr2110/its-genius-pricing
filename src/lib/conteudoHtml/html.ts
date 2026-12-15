// Fragmentos HTML do conteúdo de proposta, para colar em outro sistema (Pactuo):
// só estilo inline, sem classes, CSS, scripts, imagens ou fontes externas. Todo texto do cadastro é escapado.
export type OfertaHtml = "treinamento" | "zabbix" | "consultivo-sre" | "bodyshop";

export interface ItemHtml {
  oferta: OfertaHtml;
  /** Part number interno, ou slug quando não houver. */
  chave: string;
  nome: string;
  /** Código SKU do Protheus resolvido para o item, quando houver. */
  codigoSku: string | null;
  descritivoSku: string | null;
  /** Campos vazios ou marcados [A CONFIRMAR]. */
  pendencias: string[];
  html: string;
  /** SKU que passará a valer (Zabbix Academy com a troca ainda desligada). */
  skuFuturo?: string | null;
  /** Variação do item (BodyShop: senioridade, nível e área). */
  variante?: string;
  /** Ausente = ativo. Itens inativos saem com o selo "Inativo" no índice. */
  ativo?: boolean;
  /** Agrupa os cartões do índice (BodyShop: área). */
  grupo?: string;
  /** Colunas a mais no manifesto, depois das colunas comuns. */
  extrasManifesto?: Record<string, string>;
}
export interface ResultadoConteudo { itens: ItemHtml[]; comum: ItemHtml[] }
export type DescritivoSku = (codigo: string) => string | undefined;

export const A_CONFIRMAR = "[A CONFIRMAR]";
const VERDE = "#00754A", FOREST = "#17392F", TEXTO = "#1a1a1a", BORDA = "#cccccc", AMARELO = "#fff59d";
const P = "margin:0 0 10px 0";

export const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const marca = `<span style="background:${AMARELO}">${esc(A_CONFIRMAR)}</span>`;
/** Escapa e destaca as pendências em amarelo, como no Word. */
/** Vale para "[A CONFIRMAR]" e para a forma comentada do cadastro, "[A CONFIRMAR: o que falta]". */
const PENDENCIA = /\[A CONFIRMAR[^\]]*\]/g;
export const escDestacado = (s: unknown) => esc(s).replace(PENDENCIA, (m) => `<span style="background:${AMARELO}">${m}</span>`);
export const vazio = (v: unknown) => v == null || String(v).trim() === "";
export const temPendencia = (v: unknown) => /\[A CONFIRMAR[^\]]*\]/.test(String(v ?? ""));

const linhasDe = (t: string) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const MARCADOR = /^[•·▪■\-–—*]\s+/;

export function listaHtml(itens: string[]): string {
  return `<ul style="margin:0 0 10px 0;padding-left:22px">${itens.map((i) => `<li style="margin:0 0 4px 0">${escDestacado(i)}</li>`).join("")}</ul>`;
}
/** Parágrafo vira <p>; quebra simples vira <br>; texto em que toda linha começa com marcador vira lista. */
export function textoHtml(texto: string, modo: "auto" | "lista" = "auto"): string {
  const t = String(texto ?? "").trim();
  if (!t) return "";
  const ls = linhasDe(t);
  if (modo === "lista") return listaHtml(ls.map((l) => l.replace(MARCADOR, "")));
  if (ls.length > 1 && ls.every((l) => MARCADOR.test(l))) return listaHtml(ls.map((l) => l.replace(MARCADOR, "")));
  return t.split(/\r?\n\s*\r?\n/).map((p) => `<p style="${P}">${linhasDe(p).map(escDestacado).join("<br>")}</p>`).join("");
}
/** Só http(s) vira link; qualquer outra coisa sai como texto escapado. */
export function linkHtml(url: string): string {
  const u = String(url ?? "").trim();
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(u)) return `<p style="${P}">${escDestacado(u)}</p>`;
  return `<p style="${P}"><a href="${esc(u)}" style="color:${VERDE}">${esc(u)}</a></p>`;
}
export function tabelaHtml(linhas: [string, string][], cabecalho?: [string, string]): string {
  const td = `border:1px solid ${BORDA};padding:6px 8px;vertical-align:top;text-align:left`;
  const cab = cabecalho ? `<tr>${cabecalho.map((c) => `<th style="${td};background:#f2f2f2">${esc(c)}</th>`).join("")}</tr>` : "";
  return `<table style="border-collapse:collapse;margin:0 0 10px 0;font-family:Arial,sans-serif;font-size:14px;color:${TEXTO}">${cab}${linhas.map(([a, b]) =>
    `<tr><td style="${td};font-weight:bold">${escDestacado(a)}</td><td style="${td}">${escDestacado(b).replace(/\r?\n/g, "<br>")}</td></tr>`).join("")}</table>`;
}

/** Monta um fragmento e registra as pendências de cada campo. */
export class Fragmento {
  private partes: string[] = [];
  readonly pendencias: string[] = [];
  private pendente(rotulo: string) { if (!this.pendencias.includes(rotulo)) this.pendencias.push(rotulo); }

  titulo(nome: string, aConfirmar = false) {
    this.partes.push(`<h2 style="font-family:Arial,sans-serif;font-size:20px;color:${FOREST};margin:0 0 6px 0">${escDestacado(nome)}${aConfirmar ? ` ${marca}` : ""}</h2>`);
    if (aConfirmar) this.pendente("Conteúdo a confirmar");
    if (temPendencia(nome)) this.pendente("Nome");
    return this;
  }
  subtitulo(t: string) { if (!vazio(t)) this.partes.push(`<p style="${P};font-style:italic">${escDestacado(t)}</p>`); return this; }
  bloco(t: string) { this.partes.push(`<h3 style="font-family:Arial,sans-serif;font-size:16px;color:${VERDE};margin:18px 0 8px 0">${esc(t)}</h3>`); return this; }
  rotulo(t: string) { this.partes.push(`<p style="margin:10px 0 4px 0;font-weight:bold">${esc(t)}</p>`); return this; }
  campo(rotulo: string, texto: unknown, modo: "auto" | "lista" | "link" = "auto") {
    if (vazio(texto)) return this;
    const t = String(texto);
    if (temPendencia(t)) this.pendente(rotulo);
    this.rotulo(rotulo);
    this.partes.push(modo === "link" ? linkHtml(t) : textoHtml(t, modo));
    return this;
  }
  /** Corpo de um bloco cujo título já é o rótulo do campo. */
  campoSemRotulo(rotulo: string, texto: unknown, modo: "auto" | "lista" = "auto") {
    if (vazio(texto)) return this;
    if (temPendencia(texto)) this.pendente(rotulo);
    this.partes.push(textoHtml(String(texto), modo));
    return this;
  }
  lista(rotulo: string | null, itens: string[]) {
    if (!itens.length) return this;
    if (rotulo) { this.rotulo(rotulo); if (itens.some(temPendencia)) this.pendente(rotulo); }
    this.partes.push(listaHtml(itens));
    return this;
  }
  tabela(rotuloPendencia: string, linhas: [string, string][], cabecalho?: [string, string]) {
    const ls = linhas.filter(([, v]) => !vazio(v));
    if (!ls.length) return this;
    for (const [a, b] of ls) if (temPendencia(a) || temPendencia(b)) this.pendente(a && !temPendencia(a) ? a : rotuloPendencia);
    this.partes.push(tabelaHtml(ls, cabecalho));
    return this;
  }
  bruto(html: string) { this.partes.push(html); return this; }
  get tamanho() { return this.partes.length; }
  /** Raiz <section>, sem <html>/<head>/<body>. */
  fechar(chave: string, sku: string | null, extra: Record<string, string | null | undefined> = {}): string {
    const attrs = Object.entries({ "data-chave": chave, "data-sku": sku ?? "", ...extra }).filter(([, v]) => v != null).map(([k, v]) => `${k}="${esc(v)}"`).join(" ");
    return `<section ${attrs} style="font-family:Arial,sans-serif;font-size:14px;color:${TEXTO};line-height:1.5">${this.partes.join("")}</section>`;
  }
}

/** Chaves únicas e seguras para nome de arquivo (o segundo item com a mesma chave usa a alternativa). */
export function chaveUnica(usadas: Set<string>, preferida: string | null | undefined, alternativa: string): string {
  const limpa = (s: string) => s.trim().replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "");
  let k = limpa(preferida ?? "") || limpa(alternativa) || "item";
  if (usadas.has(k.toLowerCase())) k = limpa(alternativa) || k;
  for (let i = 2; usadas.has(k.toLowerCase()); i++) k = `${limpa(alternativa) || "item"}_${i}`;
  usadas.add(k.toLowerCase());
  return k;
}
