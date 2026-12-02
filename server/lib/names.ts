export interface ParsedParticipantName {
  name: string;
  normalizedName: string;
}

export type ParseNamesResult =
  | { ok: true; names: ParsedParticipantName[] }
  | { ok: false; error: string; duplicates?: string[] };

const MAX_PARTICIPANTS = 500;
const MAX_NAME_LENGTH = 100;

export function parseAndValidateNames(rawNames: string): ParseNamesResult {
  if (typeof rawNames !== 'string') {
    return {
      ok: false,
      error: 'Informe os nomes dos participantes (um por linha).',
    };
  }

  const lines = rawNames
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    return {
      ok: false,
      error: 'Informe pelo menos 2 participantes (um nome por linha).',
    };
  }

  if (lines.length > MAX_PARTICIPANTS) {
    return {
      ok: false,
      error: `O limite máximo é de ${MAX_PARTICIPANTS} participantes por sorteio.`,
    };
  }

  const tooLong = lines.find((name) => name.length > MAX_NAME_LENGTH);
  if (tooLong) {
    return {
      ok: false,
      error: `Cada nome deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`,
    };
  }

  const seen = new Map<string, string>();
  const duplicateSet = new Set<string>();
  const parsed: ParsedParticipantName[] = [];

  for (const name of lines) {
    const normalizedName = name.toLocaleLowerCase('pt-BR');
    if (seen.has(normalizedName)) {
      duplicateSet.add(seen.get(normalizedName)!);
    } else {
      seen.set(normalizedName, name);
      parsed.push({ name, normalizedName });
    }
  }

  if (duplicateSet.size > 0) {
    const duplicates = Array.from(duplicateSet);
    return {
      ok: false,
      error: `Nomes duplicados encontrados: ${duplicates.join(', ')}. Diferencie com sobrenome ou apelido.`,
      duplicates,
    };
  }

  return { ok: true, names: parsed };
}
