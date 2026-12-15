// Regras do código SKU do Protheus (BU ITS): ITS-[FAMÍLIA]-[OFERTA]-[VARIANTE]. Puro — ver src/test/skuProtheus.test.ts.
// Mesma regra da restrição tax_product_codes_sku_formato no banco.

export const SKU_REGEX = /^ITS-[A-Z]{3}-[A-Z0-9]{3}(-[A-Z0-9]{2,3})?$/;
export const SKU_CODIGO_MAX = 15;
export const SKU_DESCRITIVO_MAX = 100;

export const FAMILIAS_SKU = ["ITO", "OBSERVABILIDADE", "CLOUD", "DATACENTER"] as const;
export const TIPOS_SKU = ["SERV", "SW", "HW"] as const;
export const TIPOS_OFERTA_SKU = [
  "Serviço recorrente", "Serviço pontual (projeto)", "Outsourcing", "SaaS", "Software licenciado", "Hardware", "Hardware as a Service",
] as const;

/** O código segue o padrão SKU? (códigos antigos, como TMP-… ou 900-…, não seguem). */
export const ehCodigoSku = (codigo: string | null | undefined): boolean =>
  !!codigo && codigo.length <= SKU_CODIGO_MAX && SKU_REGEX.test(codigo);

/** Família sugerida pelo segundo segmento do código (ITO, OBS); demais ficam para o usuário escolher. */
export function familiaDoCodigo(codigo: string): string | null {
  const seg = codigo.split("-")[1];
  return seg === "ITO" ? "ITO" : seg === "OBS" ? "OBSERVABILIDADE" : null;
}

/** Nome curto: descritivo sem o prefixo "SELB - ITS - TIPO - FAMÍLIA - ", em caixa normal. */
export function nomeDoDescritivo(descritivo: string): string {
  const partes = descritivo.split(" - ").map((p) => p.trim()).filter(Boolean);
  const resto = partes.length > 4 && partes[0] === "SELB" ? partes.slice(4) : partes;
  const SIGLAS = /^(ITO|M\d|SAAS|HA|SRE|TI|SLA|APM)$/;
  return resto.map((p) => p.split(" ").map((w) => (SIGLAS.test(w) ? (w === "SAAS" ? "SaaS" : w) : w.length <= 2 && !/\d/.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase())).join(" ")).join(" - ");
}

/** Erros de um novo SKU (lista vazia = válido). `existentes` = códigos já cadastrados. */
export function validarNovoSku(novo: { codigo: string; descritivo: string }, existentes: string[]): string[] {
  const erros: string[] = [];
  const { codigo, descritivo } = novo;
  if (!codigo) erros.push("Informe o código.");
  else {
    if (codigo.length > SKU_CODIGO_MAX) erros.push(`O código tem ${codigo.length} caracteres; o limite é ${SKU_CODIGO_MAX}.`);
    if (!SKU_REGEX.test(codigo)) erros.push("Formato inválido: use ITS-FAMÍLIA-OFERTA ou ITS-FAMÍLIA-OFERTA-VARIANTE, em maiúsculas, números e hífen.");
    if (existentes.includes(codigo)) erros.push("Este código já existe no cadastro.");
  }
  if (!descritivo.trim()) erros.push("Informe o descritivo.");
  else {
    if (descritivo.length > SKU_DESCRITIVO_MAX) erros.push(`O descritivo tem ${descritivo.length} caracteres; o limite é ${SKU_DESCRITIVO_MAX}.`);
    if (descritivo !== descritivo.toUpperCase()) erros.push("O descritivo deve estar em maiúsculas.");
    if (/[\u00C0-\u017F]/.test(descritivo)) erros.push("O descritivo não pode ter acentos.");
  }
  return erros;
}
