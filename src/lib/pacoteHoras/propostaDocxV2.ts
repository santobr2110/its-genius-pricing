// Layout Selbetti do SRE, preenchido exclusivamente pelo modelo congelado do PH.
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import { realcarPendencias } from "@/lib/zabbix/propostaDocxV2";
import { textoDemonstrativo } from "@/lib/pricing/demonstrativoCliente";
import { A_CONFIRMAR, dataExtenso, type ModeloPropostaPh } from "./proposta";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
const horas = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h`;
const ou = (s?: string) => s?.trim() || A_CONFIRMAR;
const linhas = (s?: string) => (s ?? "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
const par = (s: string) => { const i = s.indexOf("|"); return i < 0 ? { rotulo: "", valor: s } : { rotulo: s.slice(0, i).trim(), valor: s.slice(i + 1).trim() }; };

export function montarDadosTemplatePh(m: ModeloPropostaPh) {
  const p = m.conteudoTemplate ?? {};
  const numeros = linhas(p.proposta_numeros).map(par);
  const dataValidade = new Date(`${m.data}T12:00:00Z`);
  dataValidade.setUTCDate(dataValidade.getUTCDate() + m.validadeDias);
  const itens = m.modalidade === "pacote"
    ? m.pacotes.map((i) => ({ sku: p.produto_padrao || "PH", descricao: `Pacote ${i.nivel} — ${i.tecnologias.join(", ")} (${horas(i.horas)} · ${brl(i.valorHora)}/h)`, qtd: "1", unitario: brl(i.total), total_item: brl(i.total) }))
    : [{ sku: p.produto_padrao || "PH", descricao: `${m.titulo} (${horas(m.horasTotal)})`, qtd: "1", unitario: brl(m.total), total_item: brl(m.total) }];
  const blocos = m.modalidade === "pacote"
    ? m.pacotes.map((i) => ({ titulo: `Pacote ${i.nivel}`, subtitulo: horas(i.horas), campos: [{ label: "Tecnologias cobertas", texto: i.tecnologias.join(", ") }, { label: "Descrição", texto: m.descricao }, { label: "Fora do escopo", texto: m.foraEscopo }] }))
    : m.fases.map((f) => ({ titulo: f.fase, subtitulo: horas(f.horas), campos: f.atividades.map((a) => ({ label: ou(a.atividade), texto: [a.tecnologia, horas(a.horas), a.observacao].filter(Boolean).join(" · ") })) }));
  return {
    titulo_oferta: m.titulo, titulo_oferta_nivel: m.titulo,
    linha_capa: [m.cliente, m.codigo, m.salesforce ? `OP-${m.salesforce}` : ""].filter(Boolean).join(" · "),
    linha_contato: m.contato ? `A/C ${m.contato}${m.email ? ` · ${m.email}` : ""}` : "",
    data_extenso: `${m.cidade}, ${dataExtenso(m.data)}.`, consultor: ou(m.consultor), consultor_cargo: ou(p.proposta_consultor_cargo),
    ...Object.fromEntries([0, 1, 2, 3, 4].flatMap((i) => [[`num${i + 1}_valor`, numeros[i]?.rotulo || ""], [`num${i + 1}_rotulo`, numeros[i]?.valor || ""]])),
    objeto: `${m.descricao}\n${m.foraEscopo === A_CONFIRMAR ? "" : `Fora do escopo: ${m.foraEscopo}`}`,
    diferenciais: linhas(p.proposta_diferenciais).map((s) => { const x = par(s); return { titulo: x.rotulo || x.valor, texto: x.rotulo ? x.valor : "", tem_texto: !!x.rotulo }; }),
    confidencialidade: ou(p.proposta_confidencialidade),
    tem_tecnica: true, tem_suporte: false, tem_academy: true, quebra_academy: false,
    intro_suporte: [], recursos: [], apoio: [], servicos: [], extras: [],
    blocos_academy: [{ titulo: m.titulo, subtitulo: horas(m.horasTotal), campos: [{ label: "Descrição", texto: m.descricao }, { label: "Fora do escopo", texto: m.foraEscopo }] }, ...blocos],
    itens, total: brl(m.total),
    demonstrativos_cliente: m.demonstrativo ? [{ titulo: "Composição do preço ao cliente — Total", texto: textoDemonstrativo(m.demonstrativo) }] : [],
    validade_ate: dataExtenso(dataValidade.toISOString().slice(0, 10)),
    pagamentos: [{ rotulo: "Prazo de pagamento:", texto: ou(m.condicoesPagamento) }],
    validade_horas: m.modalidade === "pacote" ? m.validadeHoras : "Conforme o escopo do projeto",
    observacoes: [...linhas(m.observacoes), ...linhas(p.proposta_observacoes), ...linhas(p.proposta_texto_tributario), "Faturamento sujeito à aprovação de crédito."],
    dados_faturamento: linhas(p.proposta_dados_faturamento).length ? linhas(p.proposta_dados_faturamento).map(par) : [{ rotulo: "", valor: A_CONFIRMAR }],
    referente: `${m.cliente} — ${m.codigo} — ${m.titulo}`,
    itens_aceite: itens.map((i) => ({ linha: `${i.qtd} × ${i.sku} — ${i.descricao} — ${i.total_item}` })), cliente_razao: ou(m.cliente),
  };
}

export function renderizarTemplatePh(buf: ArrayBuffer | Uint8Array, m: ModeloPropostaPh): PizZip {
  const doc = new Docxtemplater(new PizZip(buf), { paragraphLoop: true, linebreaks: true, nullGetter: () => A_CONFIRMAR });
  doc.render(montarDadosTemplatePh(m));
  const zip = doc.getZip();
  const xml = zip.file("word/document.xml");
  if (!xml) throw new Error("Documento de proposta inválido.");
  zip.file("word/document.xml", realcarPendencias(xml.asText()));
  return zip;
}

export async function gerarPropostaPhDocxV2(m: ModeloPropostaPh): Promise<Blob> {
  const r = await fetch(import.meta.env.BASE_URL + "templates/proposta-ph-template.docx");
  if (!r.ok) throw new Error("Modelo Word do Pacote de Horas não encontrado.");
  return renderizarTemplatePh(await r.arrayBuffer(), m).generate({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", compression: "DEFLATE" });
}