/**
 * Código de cotação único entre todos os usuários.
 * Cada usuário só enxerga as próprias cotações, então o "próximo código" calculado
 * na tela pode já pertencer a outra pessoa. Aqui a gravação é repetida com o
 * número seguinte sempre que o banco recusa o código por já estar em uso.
 */
type ErroBanco = { code?: string; message?: string } | null;

const MAX_TENTATIVAS = 200;

export function codigoJaEmUso(erro: ErroBanco): boolean {
  return !!erro && erro.code === "23505" && (erro.message ?? "").includes("quote_code");
}

/** ITS-BS-20261222-001 → ITS-BS-20261222-002 (mantém a largura da sequência). */
export function codigoSeguinte(codigo: string): string {
  const m = /^(.*-)(\d+)$/.exec(codigo);
  if (!m) throw new Error(`Código de cotação fora do padrão: ${codigo}`);
  return `${m[1]}${String(Number(m[2]) + 1).padStart(m[2].length, "0")}`;
}

export async function inserirComCodigoLivre<T>(
  codigoInicial: string,
  inserir: (codigo: string) => PromiseLike<{ data: T | null; error: ErroBanco }>,
): Promise<{ data: T; codigo: string }> {
  let codigo = codigoInicial;
  for (let i = 0; i < MAX_TENTATIVAS; i++) {
    const { data, error } = await inserir(codigo);
    if (!error) {
      if (data == null) throw new Error("A cotação não foi gravada");
      return { data, codigo };
    }
    if (!codigoJaEmUso(error)) throw error;
    codigo = codigoSeguinte(codigo);
  }
  throw new Error("Não foi possível reservar um código de cotação livre. Tente novamente.");
}
