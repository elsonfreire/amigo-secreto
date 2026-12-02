import { describe, expect, it } from 'vitest';
import { generateDerangement } from '../lib/derangement.js';
import { parseAndValidateNames } from '../lib/names.js';

describe('parseAndValidateNames', () => {
  it('remove linhas em branco e espaços extras', () => {
    const result = parseAndValidateNames('  Ana   Silva \n\n  Bruno  \r\n  Carla \n');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.names.map((n) => n.name)).toEqual(['Ana Silva', 'Bruno', 'Carla']);
    }
  });

  it('rejeita listas com menos de 2 participantes', () => {
    expect(parseAndValidateNames('').ok).toBe(false);
    expect(parseAndValidateNames('Apenas Um').ok).toBe(false);
  });

  it('bloqueia nomes duplicados ignorando maiúsculas e minúsculas', () => {
    const result = parseAndValidateNames('Maria\nJoão\nmaria\nPedro');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.duplicates).toEqual(['Maria']);
    }
  });
});

describe('generateDerangement', () => {
  it('lança erro com menos de 2 itens', () => {
    expect(() => generateDerangement([])).toThrow();
    expect(() => generateDerangement(['A'])).toThrow();
  });

  it('com 2 participantes sempre faz sorteio mútuo (A->B, B->A)', () => {
    for (let i = 0; i < 20; i++) {
      const result = generateDerangement(['Ana', 'Bruno']);
      expect(result.get('Ana')).toBe('Bruno');
      expect(result.get('Bruno')).toBe('Ana');
    }
  });

  it('garante bijeção e zero pontos fixos para vários tamanhos', () => {
    for (const size of [3, 4, 10, 50]) {
      const items = Array.from({ length: size }, (_, idx) => idx + 1);
      for (let run = 0; run < 50; run++) {
        const result = generateDerangement(items);
        expect(result.size).toBe(size);

        const receivers = new Set<number>();
        for (const giver of items) {
          const receiver = result.get(giver);
          expect(receiver).toBeDefined();
          expect(receiver).not.toBe(giver);
          receivers.add(receiver!);
        }
        expect(receivers.size).toBe(size);
      }
    }
  });

  it('permite sorteio mútuo (ciclos de tamanho 2) quando N >= 4', () => {
    const items = [1, 2, 3, 4];
    let mutualPairsCount = 0;

    // Para N=4 existem 9 derangements, dos quais 3 são pares mútuos (33,3%)
    for (let run = 0; run < 600; run++) {
      const result = generateDerangement(items);
      const hasMutual = items.some((a) => {
        const b = result.get(a)!;
        return result.get(b) === a;
      });
      if (hasMutual) {
        mutualPairsCount++;
      }
    }

    expect(mutualPairsCount).toBeGreaterThan(100);
    expect(mutualPairsCount).toBeLessThan(350);
  });
});
