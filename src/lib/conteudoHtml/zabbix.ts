// Conteúdo de proposta das Subscrições Zabbix em HTML. Os textos saem do mesmo modelo da proposta
// (montarModeloProposta + montarDadosTemplateV2), com um carrinho só de catálogo: sem preço, cliente ou datas.
import { SKU_ACADEMY, paramsFromRows, type ZabbixContent, type ZabbixSubscription } from "@/lib/zabbix/calc";
import type { CarrinhoZbx } from "@/lib/zabbix/carrinho";
import { A_CONFIRMAR, CAMPOS_CONTEUDO, ehAcademy, montarModeloProposta } from "@/lib/zabbix/proposta";
import { montarDadosTemplateV2 } from "@/lib/zabbix/propostaDocxV2";
import { Fragmento, chaveUnica, escDestacado, vazio, type DescritivoSku, type ItemHtml, type ResultadoConteudo } from "./html";

const UNIDADE: Record<string, string> = { server: "Server", proxy: "Proxy", tier: "Tier", aluno: "Aluno", assinatura: "Assinatura" };
const ESCOPO = ["Descrição", "Escopo de atendimento", "SLA", "Canais de atendimento", "Idioma", "Abrangência"];
const txt = (v: unknown) => (v == null ? "" : String(v)).trim();

/** Carrinho só com os itens do catálogo (preço zero): serve apenas para a proposta montar os textos. */
export function carrinhoDeCatalogoZbx(subs: ZabbixSubscription[]): CarrinhoZbx {
  return { precoFinalTotal: 0, linhas: subs.map((s) => ({ erros: [], precoFinal: 0, listaUnitariaBrl: 0,
    entrada: { subscriptionId: s.id, nome: s.nome, partNumber: s.part_number, quantidade: 1, listaUsd: null, listaBrl: null } })) } as unknown as CarrinhoZbx;
}

export function conteudoZabbix(a: {
  subs: ZabbixSubscription[]; contents: ZabbixContent[]; params: { key: string; value: unknown }[]; descritivoSku?: DescritivoSku;
}): ResultadoConteudo {
  const ativos = a.subs.filter((s) => s.ativo);
  const prm = paramsFromRows(a.params);
  const modelo = montarModeloProposta({
    res: carrinhoDeCatalogoZbx(ativos), contents: a.contents, params: a.params,
    cliente: "", contato: "", email: "", consultor: "", codigo: null, versao: null, hojeISO: "2000-01-01", validadeDias: prm.validadeDias,
    niveis: Object.fromEntries(ativos.map((s) => [s.id, s.nivel])), matriz: [],
  });
  const t = montarDadosTemplateV2(modelo);
  const modulos = modelo.v2?.academyModulos ?? [];
  const usadas = new Set<string>();

  const itens = ativos.map((s): ItemHtml => {
    const b = modelo.blocos.find((x) => x.partNumber === s.part_number)!;
    const c = a.contents.find((x) => x.subscription_id === s.id);
    const academy = ehAcademy(s.part_number) || s.categoria === "academy";
    const chave = chaveUnica(usadas, s.part_number, s.slug);
    // Mesma regra do carrinho: com a troca ligada, o Academy usa o SKU novo.
    const codigoSku = (prm.academySkuAtivo && SKU_ACADEMY[s.part_number]) || txt(s.codigo_produto) || prm.produtos[s.categoria] || null;
    const skuFuturo = !prm.academySkuAtivo && SKU_ACADEMY[s.part_number] && SKU_ACADEMY[s.part_number] !== codigoSku ? SKU_ACADEMY[s.part_number] : null;
    const campo = (rotulo: string) => b.campos.find((x) => x.label === rotulo)?.texto ?? A_CONFIRMAR;

    const f = new Fragmento().titulo(b.titulo, b.aConfirmar).subtitulo(b.tagline ?? "");
    f.bloco("Identificação").tabela("Identificação", [
      ["Nome", b.titulo], ["Tagline", b.tagline ?? ""], ["Nível", txt(s.nivel)],
      ["Unidade de venda", UNIDADE[s.unidade] ?? s.unidade], ["Vigência", `${modelo.vigenciaMeses} meses`],
    ]);
    f.bloco("Escopo");
    for (const { label } of CAMPOS_CONTEUDO.filter((k) => ESCOPO.includes(k.label))) f.campo(label, campo(label));
    f.bloco("Entrega");
    for (const { label } of CAMPOS_CONTEUDO.filter((k) => !ESCOPO.includes(k.label))) f.campo(label, campo(label));
    if (academy) f.lista("Módulos disponíveis", modulos.length ? modulos : [A_CONFIRMAR]);
    f.campo("Observações", c?.observacoes).campo("Mais informações", c?.link_mais_informacoes, "link");

    return { oferta: "zabbix", chave, nome: s.nome, codigoSku, descritivoSku: (codigoSku && a.descritivoSku?.(codigoSku)) || null,
      pendencias: f.pendencias, skuFuturo, html: f.fechar(chave, codigoSku, { "data-sku-futuro": skuFuturo }) };
  });

  // Textos da proposta que não dependem do item (os mesmos valores que o Word v2 recebe).
  const f = new Fragmento().titulo("Subscrições Zabbix — textos comuns da proposta");
  f.bloco("Introdução do suporte").campo("Introdução do suporte", t.intro_suporte.join("\n\n"));
  if (t.diferenciais.length) { f.bloco("Diferenciais"); for (const d of t.diferenciais) { f.rotulo(d.titulo); if (d.titulo.includes(A_CONFIRMAR)) f.pendencias.push("Diferenciais"); if (d.tem_texto) f.bruto(`<p style="margin:0 0 10px 0">${escDestacado(d.texto)}</p>`); } }
  const numeros = (modelo.v2?.numeros ?? []).filter((n) => !vazio(n.valor) || !vazio(n.rotulo));
  if (numeros.length) f.bloco("Números").lista("Números", numeros.map((n) => [n.valor, n.rotulo].filter(Boolean).join(" ")));
  if (modelo.objeto !== A_CONFIRMAR) f.bloco("Objeto").campo("Objeto", t.objeto);
  if (modulos.length) f.bloco("Zabbix Academy").lista("Módulos disponíveis", modulos);
  f.bloco("Condições de pagamento");
  for (const p of t.pagamentos) f.campo(p.rotulo.replace(/:$/, ""), p.texto);
  if (t.observacoes.length) f.bloco("Observações").campo("Observações", t.observacoes.join("\n"));
  f.bloco("Dados de faturamento").lista("Dados de faturamento", t.dados_faturamento.map((d) => `${d.rotulo} ${d.valor}`.trim()));
  f.bloco("Confidencialidade").campo("Confidencialidade", t.confidencialidade);
  const comum: ItemHtml[] = [{ oferta: "zabbix", chave: "_comum", nome: "Textos comuns da proposta", codigoSku: null, descritivoSku: null, pendencias: f.pendencias, html: f.fechar("_comum", null) }];
  return { itens, comum };
}
