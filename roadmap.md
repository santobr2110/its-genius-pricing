# Vale Revisada — Enterprise Tier
- [x] Cotação ITS-ZBX-20261222-001 salva na conta do Bruno, com venda R$ 525.078,24, custo intermediário R$ 293.410,00 e custo negociado final R$ 187.590,00; Public Tender e pagamento 30 dias ligados, sem alterar catálogo ou cotações anteriores. Dados comerciais copiados da cotação anterior da Vale.
- [x] 619 testes passaram sem atualizar snapshots; lista, reabertura, salvar novamente e Resumo conferidos na conta do Bruno: rentabilidade 33,52%, lucro R$ 176.026,68.
- [ ] Publicar o suporte ao custo negociado antes de abrir esta cotação no site publicado: a versão anterior ignora essa condição e calcula o custo pelo catálogo.

# BodyShop — Exportar conteúdo de proposta em HTML
- [x] 15/12/2026: botão "Exportar conteúdo (HTML)" em Configurações › Conteúdo (só page.prof.admin); um HTML por cargo × nível, ativos e inativos, índice agrupado por área, manifesto com área, nível, senioridade, observações e campos vazios; 615 testes sem atualizar snapshot; baixado pela tela (39 cargos) e Copiar HTML conferido.
- [ ] Cadastro: "Escopo de atuação" está vazio nos 39 cargos (a proposta imprime [A CONFIRMAR] nesse campo). Aguarda o usuário preencher.
- [ ] Não conferido: usuário sem page.prof.admin (a página Configurações já é bloqueada) e comparação com um PowerPoint emitido.

# Exportar conteúdo das propostas em HTML
- [x] 15/12/2026: botão "Exportar conteúdo (HTML)" na aba Conteúdo de Treinamento, Subscrições Zabbix e Consultivo SRE (só administrador da oferta); zip com um HTML por item, _comum.html, index.html com Copiar HTML e manifesto.csv; 609 testes sem atualizar snapshot; baixado nas três telas (17, 11 e 27 itens) e botão de copiar conferido.
- [ ] Não conferido: usuário sem a permissão de administração (a página Configurações já é bloqueada) e colagem no Pactuo. A matriz de níveis do suporte Zabbix não entra no pacote (não é texto proposta_*); aguarda o usuário dizer se quer.
- [ ] Pendências de cadastro que a exportação mostrou: opcionais de HA do Zabbix (6 campos vazios cada), Academy (trechos [A CONFIRMAR: …]), 9 pacotes SRE específicos sem conteúdo, e no SRE os parâmetros de diferenciais/quem somos e prazo de pagamento vazios.

# BodyShop — Exportar cargos e salários em xlsx
- [x] 15/12/2026: botão "Exportar xlsx" em Configurações › Cargos (só page.prof.admin), quatro abas, valores vindos do motor; 602 testes sem atualizar snapshot; planilha baixada pela tela e conferida (39 cargos, 234 linhas cargo × faixa).
- [ ] Não conferido na tela: usuário só com page.prof.view (a página Configurações já é bloqueada para ele) e comparação visual com o Configurador (coberta por teste, mesma conta do motor).

# Códigos SKU do Protheus (Envio B)
- [x] 15/12/2026: 33 SKUs no cadastro tributário, colunas novas, troca em Treinamento, Zabbix suporte, BodyShop, Pacote de Horas e Smart ITO (alíquotas idênticas em todos os municípios), descritivo congelado por linha, Admin com criação validada, Resumos com Código SKU e Descritivo; 597 testes sem atualizar snapshot.
- [x] BodyShop: usuário decidiu manter o código só por remoto/presencial (código do cargo segue fora da conta).
- [ ] Zabbix Academy: troca pronta atrás de "SKU do Academy ativo" (desligado). Hoje o Academy já é 8.02 (ZBX6/ZBX7), então ligar não muda preço (R$ 9.550,00 e R$ 4.500,00). Aguarda o usuário ligar.
- [ ] Opcionais de HA (SUP-ZBX-HA-GLD/PLT) fora da tabela do Envio B: continuam em ZBX2/ZBX3. Aguarda definição do SKU.
- [ ] SRE e Smart Service Desk sem SKU nesta rodada (selo "SKU a definir"); ITS-ITO-IMP, ITS-OBS-ZSA e ITS-OBS-ASM cadastrados sem uso em nenhuma calculadora.
- [ ] Publicar o app: os dados já valem no publicado (mesmo banco), mas o descritivo congelado e as telas novas só depois de publicar.

# Smart Flow · Gestão de Backup
- [x] C1: rota, permissões, parâmetros, rotinas, motor, Configurador, Resumo e Configurações (10/12/2026). IR/CSLL central por decisão do usuário.
- [ ] C2: cotações salvas, aprovação, Financeiro e proposta. Aguarda o documento da fase C2.
- [ ] Calibrar com Operações os parâmetros e rotinas "a confirmar" (pesos, taxa de chamados, custos por hora, piso mensal, seis rotinas).
- [ ] Produto fiscal próprio do Backup: hoje usa o vínculo de Flow.M1 do Smart ITO (código provisório TMP-...). Aguarda decisão do usuário.

# Smart ITO — Escopo Essencial (Bloco B)
- [x] Código: estado, regra única em rotinaMultiplicador/bucketGmuds, seletor de escopo, teto de camadas, horas N3 4–20, Gestão de TI, relatórios; 573 testes passando.
- [x] Catálogo central gravado em 10/12/2026 após a publicação do app: rotinas v5 (7 marcadas como essenciais + bkp-4, fin-1, fin-2, so-1 só em ambiente Selbetti) e mudanças v3 (as duas existentes essenciais), comentário "Escopo Essencial — ambiente Selbetti".
- [ ] Ver as telas no navegador (sem sessão na pré-visualização nesta rodada).

# PH — Proposta Word no padrão SRE
- [x] Usar a base Word SRE com parâmetros, descritivos e estrutura do PH, preservando emissões antigas.
- [x] Validar ambas modalidades (18 testes), cotação temporária salva e emitida, Word baixado e capa conferida; 80 partes visuais idênticas ao SRE e dados temporários removidos.

# Zabbix — Divergência ao salvar dados do cliente
- [x] Comparar relatórios: pagamento 30 dias mudou de 20% para 40% ao substituir snapshot no salvamento.
- [x] Preservar congelamento e resumo ao salvar dados comerciais; 74 testes passaram e cópia temporária da Vale salva/reaberta com snapshot idêntico, custo R$ 366.300 e ROI 27,94%, sem erros; cópia removida da lista.
- [x] Usuário pediu o valor correto: Vale salva com exceção Enterprise de 40%, venda R$ 861.300, custo R$ 274.725 e ROI 36,13%; reabertura autenticada conferida, sem restaurar os 20% incorretos.

# Revisão — Comissões e apresentação compacta
- [x] Conferir todas as ofertas a 20%: 7,32% aplicado; corrigir escala central vazia/inválida e mostrar comissão efetiva BodyShop, preservando históricos.
- [ ] Identificar o zero observado pelo usuário: não reproduzido na cotação salva nem no Financeiro; depende da identificação da tela/cotação afetada.
- [x] Simplificar telas e novos documentos para três valores e alíquotas como detalhe, com versões históricas preservadas.
- [x] Validar motores e regressões (343 testes), telas autenticadas ITO/BodyShop e Word Treinamento/Zabbix/SRE e PPTX BodyShop baixados/abertos.

# Auditoria — Preço final detalhado ao cliente
- [x] Avaliar motores, telas e emissores de todas as ofertas: preço sem impostos + ISS/PIS/COFINS + total; 247 testes passaram.
- [x] Consolidar cobertura, preservação de históricos e roteiro de implementação.
- [x] Implementar demonstrativo compartilhado e integrar telas, propostas e emissores preservando históricos; Treinamento exige resultado congelado íntegro para nova emissão.
- [x] Validar reconciliação e regressão sem alterar testes históricos; telas autenticadas das cinco ofertas, Word Treinamento/Zabbix/SRE e PPTX BodyShop baixados e abertos, ITO/resumo conferidos. Geradores PPTX ITO permanecem bloqueados como antes; sem emissão persistida nova nesta verificação.

# Zabbix — Public Tender
- [x] Adicionar percentual em Parâmetros e ativação no Configurador, somente Suporte.
- [x] Substituir parceria por Public Tender, combinar com pagamento 30 dias e preservar snapshots.
- [x] 88 testes passaram; Suporte Gold validado autenticado com 35% e pagamento 20% (custo R$ 28.314), salvamento/recarga e telas desktop/715px conferidos.

# Download Cotação/ROI Zabbix — Fernanda
- [x] Reproduzir o aviso com a cotação salva da Fernanda e carregamento lento.
- [x] Aguardar o resumo antes de exportar, cobrindo também as demais ofertas com a mesma falha.
- [x] 61 testes passaram; PDF ITS-ZBX-20261028-001 baixado na conta da Fernanda com carregamento lento e prévia conferida, sem alterar valores congelados.

# BodyShop — Padronização das telas
- [x] Remover Resumo da barra superior e padronizar os botões da proposta.
- [x] Ocultar parâmetros legados e rótulos estáticos, mantendo conteúdo institucional e regras comerciais sem excluir dados históricos.
- [x] Validar telas autenticadas e testes de proposta (22 testes; cotação salva carregada e visualização ROI conferida).

# Parâmetros compartilhados — IRPJ/CSLL
- [x] Centralizar IRPJ/CSLL em 10,34% e Escala Selbetti na Administração; retirar seleção ROI ITO e edição local das políticas compartilhadas.
- [x] Integrar os quatro motores preservando percentuais históricos; capturar IR e escala no Treinamento e escala no snapshot Zabbix.
- [x] Testar imposto e rentabilidade independentes, quatro motores, merge de perfil e não regressão; salvar/ler parâmetros na Administração e conferir novas cotações com 10,34% nas quatro telas autenticadas.

# Downloads do Treinamento — Fernanda
- [x] Conferir permissões e reproduzir a falha na conta afetada.
- [x] Corrigir a ordem de carregamento da página de proposta, sem alterar permissões ou preços.
- [x] Validar regressão e arquivos Word/ROI com os recursos oficiais do site publicado (42 testes; downloads na conta de Fernanda; PDF de uma página conferido).

# Vinculação fiscal Smart ITO
- [x] Confirmar divergências: 17 SKUs, camada mais alta e M2 liberado nas superiores.
- [x] Criar os 17 produtos provisórios vinculados ao código de serviço 1.07.
- [x] Implementar vínculos editáveis e seleção fiscal automática por composição, preservando snapshots e modelo clássico.
- [x] Remover o quadro fiscal antigo somente após substituir sua função.
- [x] Testar seleção, tributação, não regressão e fluxo autenticado (124 testes; aplicação fiscal e reabertura verificadas).

# BodyShop — Fase 3
- [x] Motor mensal, herança, cascata/chegada e testes dos casos fornecidos (diferença de R$ 0,02 no contrato B documentada: precisão integral versus mensal arredondado).
- [x] Configurador com condições, memorial, seleção pela função IA existente e aprovação calculada do snapshot.
- [x] Cotações isoladas, transferência pela função existente e abertura em nova aba (verificada).
- [x] Snapshots e reavaliação comparativa confirmada (salário alterado, cancelamento preservou v1 e confirmação gravou v2).
- [x] Validar testes e fluxo autenticado de salvar/reabrir/reavaliar (176 testes, telas antigas intocadas, dados temporários excluídos, largura 390 sem corte).
- [ ] Validar inserção de perfil pela IA: depende da base salarial antiga por usuário e de um cargo correspondente no catálogo BodyShop vigente; catálogo oficial está vazio.

# BodyShop — Fase 4
- [x] Financeiro: resultado mensal/contrato, impostos por cargo, parâmetros e comissões; alterações de cadastro sincronizadas nas telas.
- [x] Resumo A4 e PDF, com modo incorporado para a futura Proposta; exportação e logo verificados.
- [x] Testar fechamento financeiro, isolamento fiscal por cargo e congelamento (178 testes); fluxo autenticado de exceção fiscal salva/reaberta/desfeita e PDF, largura 390 sem corte, dados temporários excluídos.

# BodyShop — Fase 5
- [x] Modelo puro da proposta a partir do snapshot, com conteúdo e condições congelados na emissão.
- [x] Documento PDF/Word, prévia Microsoft e alternativa rápida; versões originais armazenadas. Word programático provisório conforme roteiro, até receber o modelo visual próprio.
- [x] Totais Word/PDF iguais ao Configurador; bloqueio sem salvamento; emissão v1/v2, reabertura e download v1 byte-idêntico; 187 testes passaram, Word validado e PDF A4 inspecionado.

# BodyShop — Fase 6
- [x] Registrar aprovação sem faixas ativas; slug profissionais-alocados coincide com Configurador e função de aprovação. RLS has_permission/admin conferida; permissões existentes intactas (somente admin tinha acesso BodyShop).
- [x] Guardar contagem/data do histórico: 0 registros, última criação NULL; nenhuma exclusão necessária, tabela e FK preservadas.
- [x] Redirecionar 11 endereços legado e 6 aliases; remover 14 arquivos aposentados, mantendo parser da importação e motores/testes históricos.
- [x] INSS opcional nasce em 0% A CONFIRMAR; edição para 11%, leitura após recarga e restauração para 0 verificadas com sessão autenticada.
- [x] 198 testes passaram; snapshots, testes Treinamento/Zabbix e permissions.ts intactos; rotas autenticadas verificadas, sem erros de execução ou compilação.
# Smart Service Desk — SD5 Sites
- [x] Regime Dedicado, exclusividade, motor de sites, tela Sites, custo no preço e alerta de rotinas; 47 testes.
- [x] Tela de Gates entregue no SD7.
- [x] Usuário decidiu manter rotinas.fieldExigeSitePresencial desligado (a confirmar).
- [x] SD6: janela Comercial não custeia madrugada nos sites; alerta de madrugada descoberta.
- [x] Alerta madrugadaDescoberta coberto por teste (calcularSd, serviceDeskSaturacao.test.ts).
- [x] SD7: Configurador com gates, travas de modalidade, alertas, painel de preço, salvar/salvar como nova/nova e aprovação.
- [x] SD8: congelamento da cotação e tela de Resumo.
- [ ] Proposta do Smart Service Desk (SD9): adiada pelo usuário (não montar ainda); formato e template a definir.

# Smart Service Desk — SD10 Painel operacional
- [x] Criar derivações puras de saturação e composição do time, com testes dos cenários A/B/C e bordas.
- [x] Compactar identificação, distribuir gates em três colunas e integrar painel compartilhado no Configurador e Resumo, preservando preço.
- [x] Validar 86 testes e telas autenticadas em desktop e celular (390px sem corte): Pool 100%, Semidedicado 18,9%, Dedicado 41,7%, sites 80%/75%, pool campo 36,7%, 15 pessoas; nenhuma cotação de teste salva.
- [x] Conferir PNG e PDF e alinhar escalas, barras e custos; manter os gates SD7 e total correto de 1.380 chamados (referência visual mostra 1.330).

- [x] SD11 — entrada de volumetria (rótulos por janela, travas padronizadas, cabeçalho de total, Gate 5 com a conta, endpoints em Módulos).
- [ ] Pendência SD11 §9: cotações salvas antes do SD5 com sites têm Gate 5 definido sobre outra base. Não corrigir automaticamente; aviso no Resumo não implementado (snapshot não guarda versão do motor para distinguir pré-SD5).

# Smart Service Desk — SD12 Crédito diurno nos sites
- [x] Crédito da rotação diurna do pool rateado pelo volume diurno; saturação do pool honesta; painel com crédito e aviso de plantão regional; S4/S5/D1/D2/D4 e cenário A com os valores novos; S8/S9 e propriedade do rateio.
- [ ] SD9: levar ao texto da proposta a premissa de plantão regional (um posto atende todos os sites na madrugada).
- [ ] Fora da ferramenta: planilha v9→v10, especificação do motor v2→v3 e canvas de referência do SD10 desatualizados.
