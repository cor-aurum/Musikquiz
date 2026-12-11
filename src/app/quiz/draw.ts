import { Category, Difficulty, Question } from './model';
import { shuffled } from './random';

export interface DrawOptions {
  /** Anzahl Fragen je Kategorie */
  counts: Record<string, number>;
  difficulties: readonly Difficulty[];
  /** Diese Fragen nur nehmen, wenn sonst nicht genug da sind (z. B. schon in früheren Quizzen gestellt). */
  avoid: ReadonlySet<string>;
}

/**
 * Zieht zufällig Fragen aus dem Katalog, geordnet nach der Reihenfolge der Kategorien. Gibt es in einer
 * Kategorie zu wenige passende Fragen, kommen so viele wie vorhanden.
 */
export function drawQuestions(
  categories: readonly Category[],
  questions: readonly Question[],
  options: DrawOptions,
  random: () => number = Math.random,
): Question[] {
  return categories.flatMap((category) => {
    const count = options.counts[category.id] ?? 0;
    if (count <= 0) return [];
    const candidates = questions.filter(
      (q) => q.categoryId === category.id && options.difficulties.includes(q.difficulty),
    );
    const fresh = shuffled(
      candidates.filter((q) => !options.avoid.has(q.id)),
      random,
    );
    const used = shuffled(
      candidates.filter((q) => options.avoid.has(q.id)),
      random,
    );
    return [...fresh, ...used].slice(0, count);
  });
}
