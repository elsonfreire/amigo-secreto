export function formatRevealDate(rawDate: string): string {
  const trimmed = rawDate.trim();
  if (!trimmed) return '';

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    const date = new Date(year, month, day);
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }).format(date);
    }
  }

  return trimmed;
}

export interface NamesPreview {
  names: string[];
  duplicates: string[];
}

export function previewNamesInput(rawNames: string): NamesPreview {
  const lines = rawNames
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter((line) => line.length > 0);

  const seen = new Map<string, string>();
  const duplicates = new Set<string>();
  const uniqueNames: string[] = [];

  for (const name of lines) {
    const normalized = name.toLocaleLowerCase('pt-BR');
    if (seen.has(normalized)) {
      duplicates.add(seen.get(normalized)!);
    } else {
      seen.set(normalized, name);
      uniqueNames.push(name);
    }
  }

  return {
    names: uniqueNames,
    duplicates: Array.from(duplicates),
  };
}
