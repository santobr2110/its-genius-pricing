/** Campos que pertencem à cotação em curso — nunca vêm de sd_params nem são sobrescritos por padrão de sistema. */
export const SD_CLIENT_FIELDS = [
  "modalidade", "itsm", "janela", "volumeDiurno", "volumeNoturno",
  "percEscalonamentoN2", "rotinasAtivo", "presencialAtivo",
  "volumeEndpoints", "tipoOperacao", "visitasMes",
  "municipio", "rentabilidadePerc", "encFinancPerc", "descontoTotalPerc",
  "sites",
] as const;
