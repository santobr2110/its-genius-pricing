// Conteúdo de proposta do BodyShop em HTML, um item por cargo × nível (ativos e inativos).
// Textos e rótulos saem do mesmo modelo da proposta (montarModeloPropostaBS), alimentado por um snapshot só de
// catálogo: sem preço, cliente, datas ou duração. A coluna descontinuada `entregaveis` nunca entra, e a
// observação interna do cargo vai só para o manifesto. BodyShop é obrigação de meio: nada aqui promete SLA.
import { paramsFromRows, type BodyshopCargo, type BodyshopContent } from "@/lib/bodyshop/calc";
import type { SnapshotBS } from "@/lib/bodyshop/carrinho";
import { A_CONFIRMAR, montarModeloPropostaBS } from "@/lib/bodyshop/proposta";
import { Fragmento, chaveUnica, type DescritivoSku, type ItemHtml, type ResultadoConteudo } from "./html";

const txt = (v: unknown) => (v == null ? "" : String(v)).trim();
const PREFIXO_DURACAO = /^Alocação de profissionais por \d+ meses\.\s*/;
/** Parâmetros que a proposta em PowerPoint não usa mais: só entram quando preenchidos. */
const preenchido = (t: string | undefined) => !!t && t !== A_CONFIRMAR;

/** Snapshot só com os cargos do catálogo (valores neutros): serve apenas para a proposta montar os textos. */
export function snapshotDeCatalogoBS(cargos: Pick<BodyshopCargo, "id" | "cargo" | "area" | "senioridade" | "nivel_num">[]): SnapshotBS {
  const lista = cargos.length ? cargos : [{ id: "_", cargo: "", area: null, senioridade: "", nivel_num: 0 }];
  return {
    rentabilidadeAlvoPerc: 0, comissaoFixaPerc: 0, retencaoPerc: 0, irpjCsllPerc: 0, encFinancPerc: 0, descontoTotalPerc: 0, duracaoMeses: 1,
    versao: 1, congeladoEm: "", congeladoPor: "", municipio: "", convencao: "padrao_site", dataInicio: null, beneficiosProporcionais: true, tiers: [],
    itens: lista.map((c) => ({ linhaId: c.id, cargoId: c.id, cargo: c.cargo, area: c.area ?? "", senioridade: c.senioridade, nivelNum: c.nivel_num, faixa: "c1" as const,
      salarioBase: 1, encargosPerc: 0, indiretosPerc: 0, beneficiosMensais: 0, beneficiosProporcionais: true, horasPadrao: 1, horasLinha: 1, regime: "integral" as const,
      quantidade: 1, descontoPerc: 0, codigoProduto: "", pisoRentabilidadePerc: null, origemParam: {}, pisPerc: 0, cofinsPerc: 0, issPerc: 0 })),
  };
}

export function conteudoBodyshop(
  cargos: BodyshopCargo[], contents: BodyshopContent[], params: { key: string; value: unknown }[], descritivoPorProduto?: DescritivoSku,
): ResultadoConteudo {
  const p = paramsFromRows(params);
  const modelo = montarModeloPropostaBS({ snapshot: snapshotDeCatalogoBS(cargos), contents, params,
    cliente: "", contato: "", email: "", consultor: "", codigo: null, salesforce: "", versao: 1, hojeISO: "2000-01-01", validadeDias: 1 });
  const skus = [p.produtoPresencial, p.produtoRemoto];
  const codigoSku = skus.join(" / ");
  const descritivoSku = skus.map((s) => descritivoPorProduto?.(s)).filter(Boolean).join(" / ") || null;
  const usadas = new Set<string>();
  const ordenados = [...cargos].sort((a, b) => txt(a.area).localeCompare(txt(b.area), "pt-BR") || a.cargo.localeCompare(b.cargo, "pt-BR") || a.nivel_num - b.nivel_num);

  const itens = ordenados.map((cg): ItemHtml => {
    const b = modelo.blocos.find((x) => x.id === cg.id)!;
    const c = contents.find((x) => x.cargo_id === cg.id);
    const chave = chaveUnica(usadas, cg.part_number_interno, cg.slug ?? cg.id);
    const senioridade = `${cg.senioridade} · nível ${cg.nivel_num}`;
    const f = new Fragmento().titulo(cg.cargo, b.aConfirmar).subtitulo([senioridade, txt(cg.area)].filter(Boolean).join(" · "));
    f.bloco("Identificação").tabela("Identificação", [["Cargo", cg.cargo], ["Senioridade", senioridade], ["Área", txt(cg.area)]]);
    const vazios: string[] = [];
    for (const campo of b.campos) {
      // A proposta imprime [A CONFIRMAR] no campo vazio; aqui o bloco não sai e o campo entra nas pendências.
      if (campo.texto === A_CONFIRMAR) { vazios.push(campo.label); f.pendencias.push(`${campo.label} (vazio)`); continue; }
      const variasLinhas = campo.texto.split(/\n+/).filter((l) => l.trim()).length > 1;
      f.bloco(campo.label).campoSemRotulo(campo.label, campo.texto, variasLinhas && campo.label !== "Descrição" ? "lista" : "auto");
    }
    return { oferta: "bodyshop", chave, nome: cg.cargo, variante: [senioridade, txt(cg.area)].filter(Boolean).join(" · "), grupo: txt(cg.area) || "Sem área",
      ativo: cg.ativo, codigoSku, descritivoSku, pendencias: f.pendencias, html: f.fechar(chave, codigoSku),
      extrasManifesto: { area: txt(cg.area), nivel: String(cg.nivel_num), senioridade: cg.senioridade, ativo: cg.ativo ? "sim" : "não", observacoes: txt(c?.observacoes), campos_vazios: vazios.join(", ") } };
  });

  const f = new Fragmento().titulo("BodyShop — textos comuns da proposta");
  f.bloco("Regime da obrigação").campoSemRotulo("Regime da obrigação", modelo.regimeObrigacao ?? A_CONFIRMAR);
  const entregaveis = modelo.entregaveisContratuais ?? [];
  f.bloco("Entregáveis contratuais da alocação");
  if (entregaveis.includes(A_CONFIRMAR)) f.pendencias.push("Entregáveis contratuais da alocação");
  f.lista(null, entregaveis);
  const objeto = modelo.objeto.replace(PREFIXO_DURACAO, "");
  if (preenchido(objeto)) f.bloco("Objeto").campoSemRotulo("Objeto", objeto);
  const numeros = modelo.numeros.filter(preenchido);
  if (preenchido(modelo.quemSomos) || numeros.length) {
    f.bloco("Quem somos");
    if (preenchido(modelo.quemSomos)) f.campoSemRotulo("Quem somos", modelo.quemSomos);
    f.lista(null, numeros);
  }
  if (preenchido(modelo.observacoes)) f.bloco("Observações").campoSemRotulo("Observações", modelo.observacoes);
  const comum: ItemHtml[] = [{ oferta: "bodyshop", chave: "_comum", nome: "Textos comuns da proposta", codigoSku: null, descritivoSku: null, pendencias: f.pendencias, html: f.fechar("_comum", null) }];
  return { itens, comum };
}
