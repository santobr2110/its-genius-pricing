# Pacote de Horas (ITO) — plano em fases

Escopo grande (módulo completo no molde do SRE). Proposta de entrega em 4 fases, cada uma testada e sem tocar nas ofertas existentes (regra zero).

## Fase 1 — Base e cadastro
- Tabelas `ph_niveis`, `ph_tecnologias`, `ph_params`, `ph_templates` com RLS `page.ph.view`/`page.ph.admin` (padrão `sre_*`), sementes do documento (níveis R$ 135, 34 tecnologias, parâmetros), todas "a confirmar".
- Código fiscal `PH` (LC 116 1.06, alíquotas herdadas, `ofertas=['pacote-horas']`).
- Permissões `page.ph.*`, oferta ativa, rota com Layout novo.
- Configurações: Níveis, Tecnologias (filtro por família, troca de nível), Parâmetros, Conteúdo, Pendências.

## Fase 2 — Motor e Configurador
- `src/lib/pacoteHoras/calc.ts` + `carrinho.ts` (custo pelo nível, GP por modalidade, cascata do SRE, descontos campanha/linha/total, piso/aprovação, congelar/entradasDoSnapshot) + `pacoteHorasCalc.test.ts`.
- Configurador modalidade A (Pacote) e B (Consultoria com fases/atividades manuais), painel de resultado, Financeiro e Resumo, cotações em `pricing_presets` (`ito`/`pacote-horas`), aprovação via fluxo existente.

## Fase 3 — Planilha e templates
- Baixar planilha padrão gerada do cadastro vivo (abas Atividades com validação, Tecnologias, Instruções) e importação com pré-visualização/correção.
- Biblioteca de templates: candidata a cada salvamento, publicar/arquivar, "Partir de template" (sem preço).

## Fase 4 — Proposta
- `montarModeloPropostaPh` único para prévia/PDF/Word, emissões congeladas, Word v1 programático com dispatch por `layoutVersao` pronto para o v2.
- AGENTS.md raiz (1 linha) e `src/lib/pacoteHoras/AGENTS.md`.

## Verificação
Testes do motor passando e `naoRegressao.test.ts` intacto em cada fase.
