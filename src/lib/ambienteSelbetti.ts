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

// ===== Escopo de gestão (Completa / Essencial) =====
export type EscopoGestao = "completa" | "essencial";
export const ROTULO_OPERATION = "Smart Operation";
export const ROTULO_OPERATION_ESSENCIAL = "Smart Operation · Escopo Essencial";
export const PARAGRAFO_ESCOPO_ESSENCIAL =
  "Escopo Essencial: a gestão cobre o sistema operacional e a disponibilidade do ambiente, com acompanhamento de consumo e custo (FinOps básico), planejamento e aplicação de atualizações de sistema operacional e gestão do backup, incluindo validação e teste de restauração. Aplicações e bancos de dados são monitorados e os eventos são notificados ao cliente, sem tratamento pela Selbetti. Itens fora deste escopo podem ser incluídos com o escopo de gestão Completa.";

interface EstadoEscopo {
  ambienteSelbetti?: boolean; tierOperation?: boolean; tierPerformance?: boolean; tierEnterprise?: boolean;
  escopoGestao?: string;
  horasN3OperationMin?: number; horasN3OperationMax?: number;
  horasN3EssencialMin?: number; horasN3EssencialMax?: number;
}

/** Essencial só vale com ambiente Selbetti + Operation; fora disso a cotação é Completa. */
export function escopoEssencialAtivo(s: { ambienteSelbetti?: boolean; tierOperation?: boolean; escopoGestao?: string }): boolean {
  return !!s.ambienteSelbetti && !!s.tierOperation && s.escopoGestao === "essencial";
}

/** Campos de escopo do inventário das rotinas (usar em todo `InventarioCounts` montado do estado). */
export function invEscopo(s: EstadoEscopo): { escopoEssencial: boolean; ambienteSelbetti: boolean } {
  return { escopoEssencial: escopoEssencialAtivo(s), ambienteSelbetti: !!s.ambienteSelbetti };
}

export function rotuloOperation(s: EstadoEscopo): string {
  return escopoEssencialAtivo(s) ? ROTULO_OPERATION_ESSENCIAL : ROTULO_OPERATION;
}

/** Essencial tem teto: com Performance ou Enterprise ligados, o escopo é Completa. */
export function escopoCompativel(s: EstadoEscopo): EscopoGestao {
  return s.escopoGestao === "essencial" && !s.tierPerformance && !s.tierEnterprise ? "essencial" : "completa";
}

/** Limites do slider de horas N3 do Operation conforme o escopo ativo. */
export function limitesHorasN3Operation(s: EstadoEscopo): { min: number; max: number } {
  return escopoEssencialAtivo(s)
    ? { min: s.horasN3EssencialMin ?? 4, max: s.horasN3EssencialMax ?? 20 }
    : { min: s.horasN3OperationMin ?? 0, max: s.horasN3OperationMax ?? 0 };
}
