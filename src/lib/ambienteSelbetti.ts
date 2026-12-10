// Marca de cotação "ambiente fornecido pela Selbetti" (Smart ITO).
// Não é parâmetro de custo: só orienta o preenchimento, limita a criticidade e muda textos.
// A redução de demanda vem do nível de criticidade já existente (sem fator próprio).

export const CRITICIDADE_MAX_AMBIENTE_SELBETTI = 1; // 0 Muito Baixo (PaaS) · 1 Baixo (IaaS)
export const ETIQUETA_AMBIENTE_SELBETTI = "Ambiente fornecido pela Selbetti";
export const PARAGRAFO_ESCOPO_AMBIENTE_SELBETTI =
  "A infraestrutura sob gestão é fornecida pela Selbetti. A camada física e de virtualização (hardware, hypervisor, storage e rede do datacenter) é coberta pelo serviço de infraestrutura contratado em separado, com os níveis de serviço daquele contrato. Esta proposta cobre a gestão a partir do sistema operacional, conforme a camada contratada.";

/** Nível aceito pelo slider: com a marca ligada, só 0 e 1. */
export function limitarCriticidade(nivel: number, ambienteSelbetti: boolean | undefined): number {
  return ambienteSelbetti ? Math.min(nivel, CRITICIDADE_MAX_AMBIENTE_SELBETTI) : nivel;
}

/** Ligar rebaixa a criticidade acima de Baixo para Baixo; desligar não mexe no nível. */
export function alternarAmbienteSelbetti(
  criticidadeNivel: number, ligar: boolean,
): { ambienteSelbetti: boolean; criticidadeNivel: number } {
  return { ambienteSelbetti: ligar, criticidadeNivel: limitarCriticidade(criticidadeNivel, ligar) };
}
