/** Bloco de custo do dimensionamento (definido na SD2). */
export interface BlocoCusto { id: string; label: string; custo: number }

/** Stub da SD1: devolve zeros até o motor da SD2 substituir este hook (o layout não muda). */
export function useSdResultado() {
  return { custoTotal: 0, precoVenda: 0, margem: 0, blocos: [] as BlocoCusto[] };
}
