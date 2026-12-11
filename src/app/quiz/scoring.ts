import { groupNumbers, isRanked, Question, Quiz } from './model';
import { hashString, seededRandom, shuffled } from './random';

/**
 * Reihenfolge der Antworten einer Multiple-Choice-Frage auf dem Bogen einer Gruppe: Eintrag `i` ist der Index der
 * Antwort im Katalog, die dort als Buchstabe `i` steht. Ohne Mischen ist es die Reihenfolge des Katalogs.
 */
export function optionOrder(quiz: Quiz, group: number, question: Question): number[] {
  if (question.type !== 'choice') return [];
  const indices = question.options.map((_, i) => i);
  if (!quiz.shuffleOptions) return indices;
  return shuffled(indices, seededRandom(hashString(`${quiz.seed}/${group}/${question.id}`)));
}

/** Position (Buchstabe) der richtigen Antwort auf dem Bogen der Gruppe; -1, wenn es keine Auswahlfrage ist. */
export function correctPosition(quiz: Quiz, group: number, question: Question): number {
  return question.type === 'choice'
    ? optionOrder(quiz, group, question).indexOf(question.correct)
    : -1;
}

/**
 * Punkte einer Gruppe für eine Frage; `undefined`, solange die Frage nicht ausgewertet ist.
 * Bei Schätzfragen und Aktionen mit Messwert hängen sie von den Werten der anderen Gruppen ab (`rankedPoints`).
 */
export function questionPoints(
  quiz: Quiz,
  question: Question,
  value: number | null | undefined,
): number | undefined {
  if (value === undefined) return undefined;
  if (value === null) return 0;
  switch (question.type) {
    case 'choice':
      return value === question.correct ? question.points : 0;
    case 'text':
      return question.points * value;
    case 'action':
      if (question.scoring === 'jury') return Math.min(Math.max(value, 0), question.points);
      return rankedPoints(quiz, question, value);
    case 'estimate':
      return rankedPoints(quiz, question, value);
  }
}

/** Abstand zur Lösung bzw. Messwert so umgerechnet, dass kleiner immer besser ist */
function measure(question: Question, value: number): number {
  if (question.type === 'estimate') return Math.abs(value - question.answer);
  if (question.type === 'action' && question.scoring === 'highest') return -value;
  return value;
}

/** Je Quiz-Stand und Frage die Werte aller Gruppen; ein Quiz-Objekt ändert sich nie, es wird ersetzt. */
const measureCache = new WeakMap<Quiz, Map<string, number[]>>();

function measuresOf(quiz: Quiz, question: Question): number[] {
  const cache = measureCache.get(quiz) ?? new Map<string, number[]>();
  measureCache.set(quiz, cache);
  let measures = cache.get(question.id);
  if (!measures) {
    measures = groupNumbers(quiz)
      .map((group) => quiz.results[group]?.[question.id])
      .filter((value): value is number => typeof value === 'number')
      .map((value) => measure(question, value));
    cache.set(question.id, measures);
  }
  return measures;
}

/**
 * Punkte nach Platz unter allen Gruppen mit einem Wert: Platz 1 bekommt alle Punkte, jeder weitere Platz
 * entsprechend weniger, der letzte von n Gruppen noch 1/n. Gleiche Werte teilen sich den Platz. Gerundet auf halbe
 * Punkte.
 */
export function rankedPoints(quiz: Quiz, question: Question, value: number): number {
  const all = measuresOf(quiz, question);
  const own = measure(question, value);
  const count = Math.max(all.length, 1);
  const rank = 1 + all.filter((other) => other < own).length;
  return Math.round(((question.points * (count - rank + 1)) / count) * 2) / 2;
}

export function maxPoints(questions: readonly Question[]): number {
  return questions.reduce((sum, q) => sum + q.points, 0);
}

export interface CategoryScore {
  categoryId: string;
  name: string;
  /** Punkte, beim Joker schon verdoppelt */
  points: number;
  max: number;
  joker: boolean;
}

export interface GroupScore {
  group: number;
  name: string;
  /** Punkte einschließlich Joker */
  points: number;
  /** Höchstpunktzahl einschließlich Joker */
  max: number;
  /** ausgewertete Fragen */
  evaluated: number;
  correct: number;
  byCategory: CategoryScore[];
  /** Abstand der Schätzung bei der Stichfrage; fehlt ohne Stichfrage oder Schätzung */
  tiebreak?: number;
  /** Platz; Gruppen mit gleicher Punktzahl (und gleichem Abstand bei der Stichfrage) teilen sich den Platz. */
  rank: number;
}

export function groupScore(quiz: Quiz, group: number): Omit<GroupScore, 'rank'> {
  const answers = quiz.results[group] ?? {};
  const byCategory = new Map<string, CategoryScore>();
  const joker = quiz.jokerEnabled ? quiz.jokers[group] : undefined;
  let evaluated = 0;
  let correct = 0;
  for (const question of quiz.questions) {
    const category = byCategory.get(question.categoryId) ?? {
      categoryId: question.categoryId,
      name: quiz.categoryNames[question.categoryId] ?? 'Ohne Kategorie',
      points: 0,
      max: 0,
      joker: question.categoryId === joker,
    };
    byCategory.set(question.categoryId, category);
    category.max += question.points;
    const earned = questionPoints(quiz, question, answers[question.id]);
    if (earned === undefined) continue;
    evaluated++;
    category.points += earned;
    if (earned >= question.points && question.points > 0) correct++;
  }
  const categories = [...byCategory.values()].map(doubleJoker);
  return {
    group,
    name: quiz.groupNames[group]?.trim() ?? '',
    points: categories.reduce((sum, c) => sum + c.points, 0),
    max: categories.reduce((sum, c) => sum + c.max, 0),
    evaluated,
    correct,
    byCategory: categories,
    tiebreak: tiebreakDistance(quiz, group),
  };
}

function doubleJoker(category: CategoryScore): CategoryScore {
  return category.joker
    ? { ...category, points: category.points * 2, max: category.max * 2 }
    : category;
}

function tiebreakDistance(quiz: Quiz, group: number): number | undefined {
  const question = quiz.questions.find((q) => q.id === quiz.tiebreakerId);
  const value = quiz.results[group]?.[quiz.tiebreakerId];
  if (question?.type !== 'estimate' || typeof value !== 'number') return undefined;
  return Math.abs(value - question.answer);
}

/** Alle Gruppen, beste zuerst. Bei gleicher Punktzahl entscheidet die Stichfrage. */
export function ranking(quiz: Quiz): GroupScore[] {
  const tiebreak = (s: Omit<GroupScore, 'rank'>) => s.tiebreak ?? Infinity;
  const scores = groupNumbers(quiz)
    .map((group) => groupScore(quiz, group))
    .sort((a, b) => b.points - a.points || tiebreak(a) - tiebreak(b) || a.group - b.group);
  return scores.map((score) => ({
    ...score,
    rank:
      scores.findIndex(
        (other) => other.points === score.points && tiebreak(other) === tiebreak(score),
      ) + 1,
  }));
}

export function isComplete(quiz: Quiz, group: number): boolean {
  const answers = quiz.results[group] ?? {};
  return quiz.questions.every((q) => answers[q.id] !== undefined);
}

/** Wert für „offen als falsch werten“: bei Auswahlfragen ungültig, sonst keine Angabe bzw. 0 Punkte */
export function emptyAnswer(question: Question): number | null {
  if (question.type === 'choice') return -1;
  if (question.type === 'text' || (question.type === 'action' && !isRanked(question))) return 0;
  return null;
}

/** Wandelt eine Buchstabenfolge der Schnelleingabe (z. B. „AC-B“) in Positionen; `-` oder `?` heißt „ungültig“. */
export function parseLetters(input: string): (number | null)[] {
  return [...input.toUpperCase().replace(/[\s,;]/g, '')].map((char) => {
    if (char === '-' || char === '?' || char === 'X') return -1;
    const index = 'ABCDEFGH'.indexOf(char);
    return index >= 0 ? index : null;
  });
}
