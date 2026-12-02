import { describe, expect, it } from 'vitest';
import { formatRevealDate, previewNamesInput } from '../format.js';

describe('formatRevealDate', () => {
  it('formata data ISO em português', () => {
    const formatted = formatRevealDate('2026-12-20');
    expect(formatted).toContain('20');
    expect(formatted.toLowerCase()).toContain('dezembro');
    expect(formatted).toContain('2026');
  });

  it('retorna string vazia quando vazia e preserva texto livre', () => {
    expect(formatRevealDate('   ')).toBe('');
    expect(formatRevealDate('Natal à noite')).toBe('Natal à noite');
  });
});

describe('previewNamesInput', () => {
  it('conta nomes únicos e detecta duplicados case-insensitive', () => {
    const preview = previewNamesInput('Ana Silva\n\nBruno\nana   silva\nCarla');
    expect(preview.names).toEqual(['Ana Silva', 'Bruno', 'Carla']);
    expect(preview.duplicates).toEqual(['Ana Silva']);
  });
});
