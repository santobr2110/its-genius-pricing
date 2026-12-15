import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { conteudoSre, conteudoTreinamento, conteudoZabbix, carrinhoDeCatalogoSre, gerarPacoteHtml } from "@/lib/conteudoHtml";
import { montarModeloPropostaSre } from "@/lib/sre/proposta";
import type { SreContent, SrePacote } from "@/lib/sre/calc";
import type { ZabbixContent, ZabbixSubscription } from "@/lib/zabbix/calc";
import type { TrainingComboItem, TrainingCourse, TrainingCourseContent } from "@/lib/treinamento/types";

const curso = (o: Partial<TrainingCourse>): TrainingCourse => ({ id: "c1", slug: "zcs", fabricante: "zabbix", nome: "Zabbix Certified Specialist", tipo: "curso", part_number_interno: "TRN-OFC-ZCS",
  catalog_product_id: null, horas_execucao: 40, dias: 5, nivel_instrutor: "A", valor_fabricante: null, custo_material_aluno: 0, custo_cloud_aluno: 0, min_alunos: 1, max_alunos: null,
  preco_referencia_mercado: null, piso_preco_aluno: null, exame_course_id: null, prerequisito_course_id: null, permite_somente_exame: false, custo_pendente: false, campos_a_confirmar: [], ativo: true, ordem: 0, ...o });
const conteudo = (o: Partial<TrainingCourseContent>): TrainingCourseContent => ({ course_id: "c1", tagline: "Do zero ao especialista", descricao: "Curso oficial.\nSegunda linha.\n\nOutro parágrafo.",
  produtos_cobertos: null, formato: "Online ao vivo", horario: null, pre_requisito: null, entregavel: "Certificado", exame_descricao: null, publico_alvo: "Analistas <script>alert(1)</script>",
  disponibilidade_texto: null, link_mais_informacoes: "https://www.zabbix.com/training", cronograma: [{ titulo: "Dia 1", topicos: ["Interface", "Itens"] }], habilidades: ["Instalar o Zabbix"],
  impacto_organizacional: null, impacto_individual: null, a_confirmar: false, ...o });
const cursos = [curso({}), curso({ id: "c2", slug: "zcp", nome: "Zabbix Certified Professional", part_number_interno: "TRN-OFC-ZCP" }),
  curso({ id: "cb", slug: "combo-zcs-zcp", nome: "Combo ZCS + ZCP", tipo: "combo", part_number_interno: null }),
  curso({ id: "ex", slug: "exm-zcs", nome: "Exame ZCS", tipo: "exame", part_number_interno: "EXM-ZCS" }),
  curso({ id: "off", slug: "inativo", nome: "Curso inativo", part_number_interno: "OFF", ativo: false })];
const combos: TrainingComboItem[] = [{ id: "i2", combo_id: "cb", course_id: "c2", ordem: 2 }, { id: "i1", combo_id: "cb", course_id: "c1", ordem: 1 }];
const prmTrn = [{ key: "produto_turma_aberta", value: "ITS-OBS-ZTR-TAB" }, { key: "produto_in_company", value: "ITS-OBS-ZTR-INC" }, { key: "produto_exame", value: "ITS-OBS-ZCE" }];
const trn = () => conteudoTreinamento({ courses: cursos, contents: [conteudo({}), conteudo({ course_id: "javascript", link_mais_informacoes: "javascript:alert(1)" })], comboItems: combos, params: prmTrn });

const pacote = (o: Partial<SrePacote>): SrePacote => ({ id: "p40", slug: "hrs-40", part_number: "HRS-ZBX-40", nome: "Pacote 40 h", descricao: null, horas_execucao: 40, pct_horas_gestao: null,
  custo_hora_execucao: null, custo_hora_gestao: null, codigo_produto: null, ativo: true, ordem: 0, campos_a_confirmar: [], ...o });
const pacotes = [pacote({}), pacote({ id: "esp", slug: "sre-upg", part_number: "SRE-UPG", nome: "Upgrade de versão" })];
const contSre: SreContent[] = [{ pacote_id: "p40", tipo: "generico", a_confirmar: true } as SreContent,
  { pacote_id: "esp", tipo: "especifico", a_confirmar: false, escopo_atividades: "Planejar o upgrade.", detalhes_adicionais: "", restricoes: "Uma janela\nUm ambiente", premissas: "Acesso liberado", fora_escopo: "Hardware" } as SreContent];
const prmSre = [{ key: "proposta_generico_titulo", value: "Serviços consultivos para Zabbix ({horas} horas)" }, { key: "proposta_generico_descricao", value: "Recurso alocado por {horas} horas." },
  { key: "proposta_generico_fora_escopo", value: "Horas adicionais;\nRecursos adicionais." }, { key: "proposta_generico_restricoes", value: "Tempo contratado." }];
const sre = () => conteudoSre({ pacotes, contents: contSre, params: prmSre });

const sub = (o: Partial<ZabbixSubscription>): ZabbixSubscription => ({ id: "s1", slug: "gold", part_number: "SUP-ZBX-SVR-GLD", nome: "Suporte Gold Server", categoria: "suporte", unidade: "server", nivel: "Gold",
  venda_brl: 0, lista_usd: null, lista_brl: null, ro_perc: null, sem_ro_perc: null, pgto30_ro_perc: null, pgto30_sem_ro_perc: null, permite_quantidade: true, quantidade_maxima: null,
  codigo_produto: "ITS-OBS-ZSB-GLD", descricao: null, piso_rentabilidade_perc: null, ativo: true, ordem: 0, campos_a_confirmar: [], ...o });
const zbx = () => conteudoZabbix({
  subs: [sub({}), sub({ id: "s2", slug: "aca", part_number: "ACA-ZBX-ANN", nome: "Zabbix Academy anual", categoria: "academy", unidade: "assinatura", nivel: null, codigo_produto: "ZBX6" })],
  contents: [{ subscription_id: "s1", tagline: null, descricao: "Suporte oficial.", escopo_atendimento: "Incidentes", sla: "", canais_atendimento: "Portal", idioma: "Português", abrangencia: "Brasil",
    entregavel: "Chamados", pre_requisito: "Versão suportada", observacoes: null, link_mais_informacoes: null, a_confirmar: false } as ZabbixContent],
  params: [{ key: "proposta_intro_suporte", value: "As subscrições combinam suporte." }, { key: "proposta_academy_modulos", value: "01 Introdução\n02 Coleta" }],
  descritivoSku: (c) => (c === "ITS-OBS-ZSB-GLD" ? "SELB - ITS - SUBSCRICAO ZABBIX GOLD" : undefined),
});
const todos = () => [trn(), sre(), zbx()].flatMap((r) => [...r.itens, ...r.comum]);

describe("Conteúdo de proposta em HTML", () => {
  it("fragmento não tem <html>, <head>, <body>, <style>, <script> nem class=", () => {
    const fr = todos();
    expect(fr.length).toBeGreaterThan(6);
    for (const f of fr) {
      expect(f.html).toMatch(/^<section data-chave="[^"]+" data-sku="[^"]*"/);
      expect(f.html).not.toMatch(/<html|<head|<body|<style|<script|class=|<img|<link/i);
    }
  });
  it("texto com <script> sai escapado e link que não é http(s) não vira <a>", () => {
    const zcs = trn().itens.find((i) => i.chave === "TRN-OFC-ZCS")!;
    expect(zcs.html).toContain("Analistas &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(zcs.html).toContain('<a href="https://www.zabbix.com/training"');
    expect(zcs.html).toContain("Curso oficial.<br>Segunda linha.</p><p");
    const mal = conteudoTreinamento({ courses: [curso({})], contents: [conteudo({ link_mais_informacoes: "javascript:alert(1)" })], comboItems: [], params: prmTrn }).itens[0];
    expect(mal.html).not.toContain("<a ");
    expect(mal.html).toContain("javascript:alert(1)");
  });
  it("pacote SRE genérico de 40 h troca {horas} por 40, igual ao título da proposta", () => {
    const item = sre().itens.find((i) => i.chave === "HRS-ZBX-40")!;
    const modelo = montarModeloPropostaSre({ res: carrinhoDeCatalogoSre([pacotes[0]]), contents: contSre, params: prmSre, cliente: { razao: "", cnpj: "", endereco: "" },
      contato: { nome: "", cargo: "", email: "" }, consultor: { nome: "", cargo: "" }, codigo: null, versao: null, hojeISO: "2026-12-15", validadeDias: 30 });
    expect(modelo.blocos[0].titulo).toBe("Serviços consultivos para Zabbix (40 horas)");
    expect(item.html).toContain(`>${modelo.blocos[0].titulo}</h2>`);
    expect(item.html).toContain("Recurso alocado por 40 horas.");
    expect(item.html).not.toContain("{horas}");
    expect(item.html).toContain("<li style=\"margin:0 0 4px 0\">Horas adicionais;</li>");
    expect(item.pendencias).toEqual([]);
  });
  it("campo [A CONFIRMAR] sai com fundo amarelo e entra em pendencias", () => {
    const esp = sre().itens.find((i) => i.chave === "SRE-UPG")!;
    expect(esp.html).toContain('<span style="background:#fff59d">[A CONFIRMAR]</span>');
    expect(esp.pendencias).toEqual(["Detalhes adicionais"]);
    const gold = zbx().itens.find((i) => i.chave === "SUP-ZBX-SVR-GLD")!;
    expect(gold.pendencias).toEqual(["SLA"]);
    const comentado = conteudoTreinamento({ courses: [curso({})], contents: [conteudo({ formato: "Online. [A CONFIRMAR: período de acesso.]" })], comboItems: [], params: prmTrn }).itens[0];
    expect(comentado.html).toContain('Online. <span style="background:#fff59d">[A CONFIRMAR: período de acesso.]</span>');
    expect(comentado.pendencias).toEqual(["Formato"]);
    const marcado = conteudoTreinamento({ courses: [curso({})], contents: [conteudo({ a_confirmar: true })], comboItems: [], params: prmTrn }).itens[0];
    expect(marcado.pendencias).toContain("Conteúdo a confirmar");
    expect(marcado.html).toContain("background:#fff59d");
  });
  it("combo lista os cursos incluídos, na ordem do cadastro", () => {
    const combo = trn().itens.find((i) => i.nome === "Combo ZCS + ZCP")!;
    expect(combo.chave).toBe("combo-zcs-zcp");
    expect(combo.html).toContain("Cursos incluídos");
    expect(combo.html.indexOf(">Zabbix Certified Specialist</li>")).toBeGreaterThan(0);
    expect(combo.html.indexOf(">Zabbix Certified Specialist</li>")).toBeLessThan(combo.html.indexOf(">Zabbix Certified Professional</li>"));
  });
  it("SKU: curso leva turma aberta / in company, exame leva o do exame e o Academy informa o SKU futuro", () => {
    const t = trn().itens;
    expect(t.find((i) => i.chave === "TRN-OFC-ZCS")!.codigoSku).toBe("ITS-OBS-ZTR-TAB / ITS-OBS-ZTR-INC");
    expect(t.find((i) => i.chave === "EXM-ZCS")!.codigoSku).toBe("ITS-OBS-ZCE");
    const z = zbx().itens;
    expect(z[0]).toMatchObject({ codigoSku: "ITS-OBS-ZSB-GLD", descritivoSku: "SELB - ITS - SUBSCRICAO ZABBIX GOLD" });
    expect(z[1]).toMatchObject({ codigoSku: "ZBX6", skuFuturo: "ITS-OBS-ZAC-ANL" });
    expect(z[1].html).toContain(">01 Introdução</li>");
  });
  it("o zip tem index.html, manifesto.csv, _comum.html e um arquivo por item ativo", async () => {
    const r = trn();
    const p = await gerarPacoteHtml("treinamento", r, new Date(2026, 11, 15));
    expect(p.nomeArquivo).toBe("Conteudo_Proposta_Treinamento_2026-12-15.zip");
    const zip = await JSZip.loadAsync(p.bytes);
    const nomes = Object.keys(zip.files).sort();
    expect(nomes).toEqual(["EXM-ZCS.html", "TRN-OFC-ZCP.html", "TRN-OFC-ZCS.html", "_comum.html", "combo-zcs-zcp.html", "index.html", "manifesto.csv"].sort());
    expect(nomes).not.toContain("OFF.html");
    expect(await zip.file("TRN-OFC-ZCS.html")!.async("string")).toBe(r.itens[0].html);
    const index = await zip.file("index.html")!.async("string");
    expect((index.match(/data-copiar=/g) ?? []).length).toBe(r.itens.length + r.comum.length);
    expect((await zip.file("manifesto.csv")!.async("string")).split("\r\n")).toHaveLength(1 + r.itens.length + r.comum.length);
  });
});
