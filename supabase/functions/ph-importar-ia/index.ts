import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { streamResponse, GatewayError } from "npm:@lovable.dev/ai-gateway";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const Body = z.object({ linhas: z.array(z.array(z.string().max(500))).min(1).max(400) });

const schema = {
  type: "object", additionalProperties: false, required: ["linhas", "observacoes"],
  properties: {
    observacoes: { type: "string" },
    linhas: { type: "array", items: { type: "object", additionalProperties: false,
      required: ["linhaPlanilha", "fase", "atividade", "tecnologiaId", "tecnologiaOriginal", "horas", "observacao", "confianca", "nota"],
      properties: {
        linhaPlanilha: { type: "integer" }, fase: { type: "string" }, atividade: { type: "string" },
        tecnologiaId: { type: "string" }, tecnologiaOriginal: { type: "string" }, horas: { type: "number" },
        observacao: { type: "string" }, confianca: { type: "string", enum: ["alta", "media", "baixa"] }, nota: { type: "string" },
      } } },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: cl } = token ? await supabase.auth.getClaims(token) : { data: null };
    const uid = cl?.claims?.sub as string | undefined;
    if (!uid) return json({ error: "Não autenticado" }, 401);
    const { data: pode } = await supabase.rpc("has_permission", { _user_id: uid, _permission_key: "page.ph.quote" });
    if (!pode) return json({ error: "Sem permissão para montar cotações de Pacote de Horas" }, 403);
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Planilha inválida", detalhes: parsed.error.flatten() }, 400);

    const { data: tecs, error } = await supabase.from("ph_tecnologias").select("id, familia, nome").eq("ativo", true).order("ordem");
    if (error || !tecs?.length) return json({ error: "Catálogo de tecnologias indisponível" }, 500);
    const catalogo = tecs.map((t) => `${t.id} | ${t.familia} | ${t.nome}`).join("\n");
    const planilha = parsed.data.linhas.map((r, i) => `${i + 1}: ${r.map((c) => c.replace(/\t/g, " ")).join("\t")}`).join("\n");

    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: `Você organiza planilhas de projetos de consultoria de TI para importação. A planilha pode ter cabeçalhos com nomes diferentes (ex.: Etapa=Fase, Tarefa=Atividade, Stack/Produto=Tecnologia, Esforço/Duração (h)=Horas), colunas fora de ordem, linhas de título, totais ou subtotais.
Regras:
- Devolva só linhas de atividade (ignore títulos, cabeçalhos, totais, subtotais e linhas vazias). linhaPlanilha = número da linha recebida.
- Fase: use a da linha; se vazia, herde a última fase informada acima ou, sem nenhuma, deduza uma fase curta pelo contexto e diga isso em nota. Padronize grafias da mesma fase.
- tecnologiaId: id EXATO do catálogo que corresponde ao que está escrito (sinônimos, abreviações, versões). Se nada corresponder com segurança, devolva "" e explique em nota. Nunca invente ids.
- tecnologiaOriginal: o texto da planilha. horas: número de horas (converta dias×8 apenas se a coluna indicar dias claramente, e diga em nota); 0 se ausente.
- confianca: alta (correspondência óbvia), media (provável), baixa (dúvida). nota: curta, em português, vazia se alta.
- observacoes: resumo curto do que foi ajustado.
Catálogo (id | família | nome):
${catalogo}`,
      input: [{ role: "user", content: `Planilha (colunas separadas por TAB):\n${planilha}` }],
      text: { format: { type: "json_schema", name: "importacao_ph", schema, strict: true } },
    });
    let txt = "";
    for await (const ev of stream) if (ev.type === "response.output_text.delta") txt += ev.delta;
    const out = JSON.parse(txt);
    const ids = new Set(tecs.map((t) => t.id));
    out.linhas = out.linhas.map((l: { tecnologiaId: string }) => (ids.has(l.tecnologiaId) ? l : { ...l, tecnologiaId: "" }));
    return json(out);
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("gateway", e.code, e.httpStatus, e.ids);
      if (e.httpStatus === 402) return json({ error: "Créditos de IA esgotados no workspace." }, 402);
      if (e.httpStatus === 429) return json({ error: "Muitas solicitações à IA. Tente em instantes." }, 429);
      return json({ error: "A IA não conseguiu analisar a planilha." }, 502);
    }
    console.error(e);
    return json({ error: "Falha ao analisar a planilha." }, 500);
  }
});
