import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { conteudoBodyshop, gerarPacoteHtml } from "@/lib/conteudoHtml";
import type { BodyshopCargo, BodyshopContent } from "@/lib/bodyshop/calc";

const cargo = (o: Partial<BodyshopCargo>): BodyshopCargo => ({ id: "a3", slug: "analista-n3", cargo: "Analista de Infraestrutura", area: "Infraestrutura", nivel_num: 3, senioridade: "Sênior",
  salario_c1: null, salario_c2: null, salario_c3: 10000, salario_c4: null, salario_c5: null, salario_c6: null, beneficios_mensais: null, encargos_perc: null, indiretos_perc: null,
  horas_mensais: null, piso_rentabilidade_perc: null, part_number_interno: null, codigo_produto: null, vigencia_inicio: "2026-01-01", vigencia_fim: null, ativo: true, ordem: 0, campos_a_confirmar: [], ...o });
const completo: BodyshopContent = { cargo_id: "a3", descricao: "Sustenta o ambiente <script>alert(1)</script>.", atividades: "• Administrar servidores\n• Monitorar a rede", competencias: "Windows Server\nLinux",
  formacao: "Superior completo em TI.", certificacoes: "ITIL 4 Foundation", entregaveis: "Relatório mensal com SLA garantido", escopo_atuacao: "Infraestrutura de servidores.", pre_requisitos: "Acessos administrativos",
  observacoes: "Nota interna: revisar com Operações", a_confirmar: false };
const cargos = [cargo({}), cargo({ id: "d1", slug: "dev-n1", cargo: "Desenvolvedor", area: "Desenvolvimento", nivel_num: 1, senioridade: "Júnior", ativo: false, part_number_interno: "PN-DEV-1" })];
const params = [{ key: "produto_presencial", value: "ITS-ITO-BSH-PRE" }, { key: "produto_remoto", value: "ITS-ITO-BSH-REM" },
  { key: "proposta_regime_obrigacao", value: "Alocação dedicada: obrigação de meio." }, { key: "proposta_entregaveis_contratuais", value: "Disponibilização do profissional\nSubstituição quando necessário" },
  { key: "proposta_objeto", value: "Profissionais de TI alocados no cliente." }, { key: "duracao_padrao_meses", value: 12 }];
const exportar = () => conteudoBodyshop(cargos, [completo], params, (c) => (c === "ITS-ITO-BSH-PRE" ? "ALOCACAO PRESENCIAL" : c === "ITS-ITO-BSH-REM" ? "ALOCACAO REMOTA" : undefined));
const item = (chave: string) => exportar().itens.find((i) => i.chave === chave)!;

describe("Conteúdo de proposta do BodyShop em HTML", () => {
  it("cargo com os sete campos gera os blocos na ordem e com os rótulos da proposta", () => {
    const it = item("analista-n3");
    const blocos = [...it.html.matchAll(/<h3 [^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]);
    expect(blocos).toEqual(["Identificação", "Descrição", "Atividades", "Competências", "Formação", "Certificações", "Escopo de atuação", "Pré-requisitos"]);
    expect(it.html).toMatch(/^<section data-chave="analista-n3" data-sku="ITS-ITO-BSH-PRE \/ ITS-ITO-BSH-REM"/);
    expect(it.html).toContain(">Administrar servidores</li>");
    expect(it.html).toContain(">Linux</li>");
    expect(it.html).not.toMatch(/<html|<head|<body|<style|<script|class=/i);
    expect(it).toMatchObject({ nome: "Analista de Infraestrutura", variante: "Sênior · nível 3 · Infraestrutura", codigoSku: "ITS-ITO-BSH-PRE / ITS-ITO-BSH-REM", descritivoSku: "ALOCACAO PRESENCIAL / ALOCACAO REMOTA", ativo: true, pendencias: [] });
  });
  it("a coluna entregaveis preenchida não aparece no fragmento", () => {
    expect(item("analista-n3").html).not.toContain("Relatório mensal");
    expect(item("analista-n3").html).not.toContain("SLA");
  });
  it("observacoes do cargo aparece no manifesto e não no fragmento", async () => {
    const r = exportar();
    expect(r.itens.every((i) => !i.html.includes("Nota interna"))).toBe(true);
    const zip = await JSZip.loadAsync((await gerarPacoteHtml("bodyshop", r, new Date(2026, 11, 15))).bytes);
    const linhas = (await zip.file("manifesto.csv")!.async("string")).split("\r\n");
    expect(linhas[0]).toBe("\ufeffoferta;chave;nome;codigo_sku;descritivo_sku;arquivo;pendencias;area;nivel;senioridade;ativo;observacoes;campos_vazios");
    expect(linhas.find((l) => l.includes('"analista-n3"'))).toContain('"Nota interna: revisar com Operações"');
    expect(linhas.find((l) => l.includes('"PN-DEV-1"'))).toContain('"Descrição, Atividades, Competências, Formação, Certificações, Escopo de atuação, Pré-requisitos"');
    expect(Object.keys(zip.files).sort()).toEqual(["PN-DEV-1.html", "_comum.html", "analista-n3.html", "index.html", "manifesto.csv"]);
    const index = await zip.file("index.html")!.async("string");
    expect(index.indexOf('class="grupo">Desenvolvimento<')).toBeLessThan(index.indexOf('class="grupo">Infraestrutura<'));
    expect(index).toContain('<span class="inativo">Inativo</span>');
  });
  it("cargo inativo é exportado com ativo = false, e campo vazio ou conteúdo ausente vira pendência", () => {
    const it = item("PN-DEV-1");
    expect(it.ativo).toBe(false);
    expect(it.pendencias).toEqual(["Conteúdo a confirmar", "Descrição (vazio)", "Atividades (vazio)", "Competências (vazio)", "Formação (vazio)", "Certificações (vazio)", "Escopo de atuação (vazio)", "Pré-requisitos (vazio)"]);
    expect(it.html).toContain("background:#fff59d");
    expect([...it.html.matchAll(/<h3 /g)]).toHaveLength(1);
  });
  it("texto com <script> sai escapado", () => {
    expect(item("analista-n3").html).toContain("Sustenta o ambiente &lt;script&gt;alert(1)&lt;/script&gt;.");
  });
  it("_comum.html tem o regime de obrigação e os entregáveis contratuais, sem preço nem duração", async () => {
    const r = exportar();
    const zip = await JSZip.loadAsync((await gerarPacoteHtml("bodyshop", r, new Date(2026, 11, 15))).bytes);
    const comum = await zip.file("_comum.html")!.async("string");
    expect(comum).toBe(r.comum[0].html);
    expect(comum).toContain("Alocação dedicada: obrigação de meio.");
    expect(comum).toContain(">Disponibilização do profissional</li>");
    expect(comum).toContain(">Substituição quando necessário</li>");
    expect(comum).toContain("Profissionais de TI alocados no cliente.");
    expect(comum).not.toMatch(/R\$|meses|Duração|Total mensal|Prazo de pagamento/);
    expect(r.comum[0].pendencias).toEqual([]);
  });
});
