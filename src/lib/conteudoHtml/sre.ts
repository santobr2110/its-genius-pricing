// Conteúdo de proposta dos Pacotes Consultivos Zabbix SRE em HTML. Os textos saem do mesmo modelo da
// proposta (montarModeloPropostaSre + montarDadosTemplateSre), inclusive a troca de {horas} do pacote genérico.
import { paramsFromRows, resolvePacote, type SreContent, type SrePacote } from "@/lib/sre/calc";
import type { CarrinhoSre } from "@/lib/sre/carrinho";
import { A_CONFIRMAR, CAMPOS_CONTEUDO_SRE, CAMPOS_ESPECIFICO_SRE, montarModeloPropostaSre, tipoPacoteSre } from "@/lib/sre/proposta";
import { montarDadosTemplateSre } from "@/lib/sre/propostaDocxV2";
import { Fragmento, chaveUnica, escDestacado, vazio, type DescritivoSku, type ItemHtml, type ResultadoConteudo } from "./html";

/** Campos cadastrados como "um item por linha". */
const EM_LISTA = new Set(["Fora do escopo", "Restrições", "Premissas"]);
/** Ordem dos campos do pacote específico; os cinco da proposta vêm do modelo, os demais só quando preenchidos. */
const ORDEM_ESPECIFICO: (keyof SreContent)[] = ["descricao", "escopo_atividades", "perfis_envolvidos", "entregavel", "forma_acionamento", "sla_atendimento",
  "validade_horas_texto", "regra_consumo", "pre_requisito", "observacoes", "detalhes_adicionais", "restricoes", "premissas", "fora_escopo", "link_mais_informacoes"];
const rotulo = (k: keyof SreContent) => CAMPOS_ESPECIFICO_SRE.find((x) => x.k === k)?.label ?? CAMPOS_CONTEUDO_SRE.find((x) => x.k === k)?.label ?? String(k);

/** Carrinho só com os pacotes do catálogo (preço zero): serve apenas para a proposta montar os textos. */
export function carrinhoDeCatalogoSre(pacotes: SrePacote[]): CarrinhoSre {
  return { precoFinalTotal: 0, linhas: pacotes.map((p) => ({ erros: [], precoFinal: 0, valorHoraExecucao: 0,
    entrada: { pacoteId: p.id, nome: p.nome, partNumber: p.part_number, horasExecucao: Number(p.horas_execucao), quantidade: 1 } })) } as unknown as CarrinhoSre;
}

export function conteudoSre(a: {
  pacotes: SrePacote[]; contents: SreContent[]; params: { key: string; value: unknown }[]; descritivoSku?: DescritivoSku;
}): ResultadoConteudo {
  const ativos = a.pacotes.filter((p) => p.ativo);
  const prm = paramsFromRows(a.params);
  const vaziaPessoa = { nome: "", cargo: "" };
  const modelo = montarModeloPropostaSre({
    res: carrinhoDeCatalogoSre(ativos), contents: a.contents, params: a.params,
    cliente: { razao: "", cnpj: "", endereco: "" }, contato: { ...vaziaPessoa, email: "" }, consultor: vaziaPessoa,
    codigo: null, versao: null, hojeISO: "2000-01-01", validadeDias: prm.validadeDias,
  });
  const t = montarDadosTemplateSre(modelo);
  const usadas = new Set<string>();

  const itens = ativos.map((p): ItemHtml => {
    const b = modelo.blocos.find((x) => x.partNumber === p.part_number)!;
    const bt = t.blocos_academy[modelo.blocos.indexOf(b)];
    const c = a.contents.find((x) => x.pacote_id === p.id);
    const chave = chaveUnica(usadas, p.part_number, p.slug);
    const codigoSku = resolvePacote(p, prm).codigoProduto || null;
    const f = new Fragmento().titulo(bt.titulo, b.aConfirmar).subtitulo(bt.subtitulo);
    f.bloco("Conteúdo do pacote");
    if (tipoPacoteSre(c) === "generico") {
      for (const campo of bt.campos) f.campo(campo.label, campo.texto, EM_LISTA.has(campo.label) ? "lista" : "auto");
    } else {
      for (const k of ORDEM_ESPECIFICO) {
        const r = rotulo(k);
        const daProposta = CAMPOS_ESPECIFICO_SRE.some((x) => x.k === k);
        const texto = daProposta ? bt.campos.find((x) => x.label === r)?.texto ?? A_CONFIRMAR : c?.[k];
        if (vazio(texto)) continue;
        f.campo(r, texto, k === "link_mais_informacoes" ? "link" : EM_LISTA.has(r) && texto !== A_CONFIRMAR ? "lista" : "auto");
      }
    }
    return { oferta: "consultivo-sre", chave, nome: p.nome, codigoSku, descritivoSku: (codigoSku && a.descritivoSku?.(codigoSku)) || null,
      pendencias: f.pendencias, html: f.fechar(chave, codigoSku) };
  });

  // Textos da proposta que não dependem do pacote (os mesmos valores que o Word recebe).
  const f = new Fragmento().titulo("Pacotes Consultivos Zabbix SRE — textos comuns da proposta");
  f.bloco("Objeto").campo("Objeto", t.objeto);
  if (t.diferenciais.length) {
    f.bloco("Diferenciais");
    for (const d of t.diferenciais) { f.rotulo(d.titulo); if (d.titulo.includes(A_CONFIRMAR)) f.pendencias.push("Diferenciais"); if (d.tem_texto) f.bruto(`<p style="margin:0 0 10px 0">${escDestacado(d.texto)}</p>`); }
  }
  const numeros = modelo.numeros.filter((n) => !vazio(n.valor) || !vazio(n.rotulo));
  if (numeros.length) f.bloco("Números").lista("Números", numeros.map((n) => [n.valor, n.rotulo].filter(Boolean).join(" ")));
  f.bloco("Condições comerciais").campo("Prazo de pagamento", t.pagamentos[0]?.texto).campo("Validade das horas contratadas", t.validade_horas);
  if (t.observacoes.length) f.bloco("Observações").campo("Observações", t.observacoes.join("\n"));
  f.bloco("Dados de faturamento").lista("Dados de faturamento", t.dados_faturamento.map((d) => `${d.rotulo} ${d.valor}`.trim()));
  f.bloco("Confidencialidade").campo("Confidencialidade", t.confidencialidade);
  const comum: ItemHtml[] = [{ oferta: "consultivo-sre", chave: "_comum", nome: "Textos comuns da proposta", codigoSku: null, descritivoSku: null, pendencias: f.pendencias, html: f.fechar("_comum", null) }];
  return { itens, comum };
}
