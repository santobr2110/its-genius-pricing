// Conteúdo de proposta do Treinamento em HTML: os mesmos campos de training_course_content que a proposta
// Word usa (sem substituições), com os rótulos do Word onde coincidem.
import { paramsFromRows } from "@/lib/treinamento/calc";
import { CAMPO_LABEL, type TrainingComboItem, type TrainingCourse, type TrainingCourseContent } from "@/lib/treinamento/types";
import { Fragmento, chaveUnica, vazio, type DescritivoSku, type ItemHtml, type ResultadoConteudo } from "./html";

const FABRICANTE: Record<string, string> = { zabbix: "Zabbix", grafana: "Grafana" };
const TIPO: Record<string, string> = { curso: "Curso", exame: "Exame", combo: "Combo", extra: "Extra" };
const CAMPOS_PENDENTES = ["ementa", "dias", "part_number_interno"];
const txt = (v: unknown) => (v == null ? "" : String(v)).trim();

export function conteudoTreinamento(a: {
  courses: TrainingCourse[]; contents: TrainingCourseContent[]; comboItems: TrainingComboItem[];
  params: { key: string; value: unknown }[]; descritivoSku?: DescritivoSku;
}): ResultadoConteudo {
  const prod = paramsFromRows(a.params).produtos;
  const porId = new Map(a.courses.map((c) => [c.id, c]));
  const usadas = new Set<string>();
  const desc = (cods: string[]) => cods.map((c) => a.descritivoSku?.(c)).filter(Boolean).join(" / ") || null;

  const itens = a.courses.filter((c) => c.ativo).map((curso): ItemHtml => {
    const c = a.contents.find((x) => x.course_id === curso.id);
    const chave = chaveUnica(usadas, curso.part_number_interno, curso.slug);
    const skus = curso.tipo === "exame" ? [prod.exame] : [prod.turmaAberta, prod.inCompany];
    const f = new Fragmento().titulo(curso.nome, !!c?.a_confirmar).subtitulo(txt(c?.tagline));
    for (const k of curso.campos_a_confirmar ?? []) if (CAMPOS_PENDENTES.includes(k)) f.pendencias.push(`${CAMPO_LABEL[k] ?? k} a confirmar`);

    // Carga horária no mesmo formato da proposta Word ("40h · 5 dia(s)").
    const dias = curso.dias ? ` · ${String(curso.dias).replace(".", ",")} dia(s)` : "";
    f.bloco("Identificação").tabela("Identificação", [
      ["Nome", curso.nome], ["Tagline", txt(c?.tagline)], ["Fabricante", FABRICANTE[curso.fabricante] ?? curso.fabricante],
      ["Tipo", TIPO[curso.tipo] ?? curso.tipo], ["Carga horária", `${curso.horas_execucao}h${dias}`],
    ]);

    const preReq = curso.prerequisito_course_id ? porId.get(curso.prerequisito_course_id)?.nome : undefined;
    const cron = (c?.cronograma ?? []).filter((m) => !vazio(m?.titulo) || m?.topicos?.length);
    const hab = (c?.habilidades ?? []).map(txt).filter(Boolean);
    const incluidos = curso.tipo === "combo"
      ? a.comboItems.filter((i) => i.combo_id === curso.id).sort((x, y) => x.ordem - y.ordem).map((i) => porId.get(i.course_id)?.nome).filter((n): n is string => !!n)
      : [];
    const temConteudo = [c?.descricao, c?.publico_alvo, c?.pre_requisito, preReq, c?.produtos_cobertos, c?.formato, c?.horario].some((v) => !vazio(v)) || cron.length || hab.length || incluidos.length;
    if (temConteudo) {
      f.bloco("Conteúdo do curso")
        .campo("Descrição", c?.descricao).campo("Público-alvo", c?.publico_alvo).campo("Pré-requisito", c?.pre_requisito)
        .campo("Curso pré-requisito", preReq).campo("Produtos cobertos", c?.produtos_cobertos)
        .campo("Formato", c?.formato).campo("Horário", c?.horario)
        .lista("Cursos incluídos", incluidos);
      if (cron.length) {
        f.rotulo("Conteúdo programático");
        cron.forEach((m, i) => { f.rotulo(`${i + 1}. ${txt(m.titulo)}`); if (!vazio(m.resumo)) f.campo("Resumo", m.resumo); f.lista(null, (m.topicos ?? []).map(txt).filter(Boolean)); });
      }
      f.lista("Habilidades", hab);
    }

    const exame = curso.exame_course_id ? porId.get(curso.exame_course_id)?.nome : undefined;
    const resultados: [string, unknown, ("auto" | "link")?][] = [
      ["Entregável", c?.entregavel], ["Exame", c?.exame_descricao], ["Exame vinculado", exame],
      ["Impacto organizacional", c?.impacto_organizacional], ["Impacto individual", c?.impacto_individual],
      ["Disponibilidade e reagendamento", c?.disponibilidade_texto], ["Mais informações", c?.link_mais_informacoes, "link"],
    ];
    if (resultados.some(([, v]) => !vazio(v))) {
      f.bloco("Certificação e resultados");
      for (const [rot, v, modo] of resultados) f.campo(rot, v, modo ?? "auto");
    }
    const codigoSku = skus.join(" / ");
    return { oferta: "treinamento", chave, nome: curso.nome, codigoSku, descritivoSku: desc(skus), pendencias: f.pendencias, html: f.fechar(chave, codigoSku) };
  });

  // Texto de observações da proposta (parâmetro observacoes_proposta), igual para qualquer curso.
  const obs = txt(a.params.find((p) => p.key === "observacoes_proposta")?.value);
  const comum: ItemHtml[] = [];
  if (obs) {
    const f = new Fragmento().titulo("Treinamento — textos comuns da proposta").bloco("Observações").campo("Observações da proposta", obs);
    comum.push({ oferta: "treinamento", chave: "_comum", nome: "Textos comuns da proposta", codigoSku: null, descritivoSku: null, pendencias: f.pendencias, html: f.fechar("_comum", null) });
  }
  return { itens, comum };
}
