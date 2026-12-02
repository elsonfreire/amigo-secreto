import { randomInt } from 'node:crypto';

const MAX_REJECTION_ATTEMPTS = 200;

/**
 * Gera um derangement (permutação sem pontos fixos) aleatório uniforme.
 * Garante que nenhum elemento mapeia para si mesmo, permitindo ciclos de
 * tamanho 2 (sorteio mútuo entre duas pessoas).
 */
export function generateDerangement<T>(items: readonly T[]): Map<T, T> {
  const n = items.length;
  if (n < 2) {
    throw new Error('São necessários pelo menos 2 participantes para o sorteio.');
  }

  for (let attempt = 0; attempt < MAX_REJECTION_ATTEMPTS; attempt++) {
    const shuffled = [...items];
    for (let i = n - 1; i > 0; i--) {
      const j = randomInt(0, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    let isDerangement = true;
    for (let i = 0; i < n; i++) {
      if (shuffled[i] === items[i]) {
        isDerangement = false;
        break;
      }
    }

    if (isDerangement) {
      return toMap(items, shuffled);
    }
  }

  // Fallback garantido caso a amostragem por rejeição exceda o limite teórico
  const shuffled = [...items];
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  for (let i = 0; i < n; i++) {
    if (shuffled[i] === items[i]) {
      const swapIndex = (i + 1) % n;
      [shuffled[i], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[i]];
    }
  }

  return toMap(items, shuffled);
}

function toMap<T>(keys: readonly T[], values: readonly T[]): Map<T, T> {
  const result = new Map<T, T>();
  for (let i = 0; i < keys.length; i++) {
    result.set(keys[i], values[i]);
  }
  return result;
}
