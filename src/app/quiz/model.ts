/** 1 = leicht, 2 = mittel, 3 = schwer */
export type Difficulty = 1 | 2 | 3;

export const DIFFICULTIES: readonly { value: Difficulty; label: string }[] = [
  { value: 1, label: 'leicht' },
  { value: 2, label: 'mittel' },
  { value: 3, label: 'schwer' },
];

export interface Category {
  id: string;
  name: string;
  description: string;
}

interface QuestionBase {
  id: string;
  categoryId: string;
  text: string;
  points: number;
  difficulty: Difficulty;
  /** Hintergrund zur Lösung, steht nur im Lösungsbogen. */
  explanation: string;
}

/** Multiple Choice: genau eine Antwort ist richtig. */
export interface ChoiceQuestion extends QuestionBase {
  type: 'choice';
  options: string[];
  /** Index der richtigen Antwort in `options` */
  correct: number;
}

/** Freitext: die Spielleitung entscheidet beim Auswerten, ob die Antwort zählt. */
export interface TextQuestion extends QuestionBase {
  type: 'text';
  answer: string;
  /** Weitere Antworten, die ebenfalls gelten */
  alternatives: string[];
  /** Schreiblinien auf dem Antwortbogen */
  lines: number;
}

/**
 * Schätzfrage: Wer am nächsten an der Lösung liegt, bekommt die vollen Punkte, die übrigen Gruppen abgestuft
 * nach ihrem Platz. Kann im Quiz als Stichfrage bei Punktgleichheit dienen.
 */
export interface EstimateQuestion extends QuestionBase {
  type: 'estimate';
  answer: number;
  /** Einheit hinter dem Eingabefeld, z. B. „cm“ oder „Jahr“ */
  unit: string;
}

/**
 * Wie eine Aktionsaufgabe gewertet wird: `jury` vergibt direkt 0 bis `points` Punkte. Bei `lowest` (z. B. Zeit)
 * und `highest` (z. B. Anzahl) wird ein Messwert eingetragen; die Punkte richten sich nach dem Platz.
 */
export type ActionScoring = 'jury' | 'lowest' | 'highest';

export const ACTION_SCORINGS: readonly { value: ActionScoring; label: string }[] = [
  { value: 'jury', label: 'Jury vergibt Punkte' },
  { value: 'lowest', label: 'Messwert, weniger ist besser (z. B. Zeit)' },
  { value: 'highest', label: 'Messwert, mehr ist besser (z. B. Anzahl)' },
];

/** Praktische Aufgabe, die die Gruppen vor allen lösen (Spielen, Klatschen, Bauen …). */
export interface ActionQuestion extends QuestionBase {
  type: 'action';
  /** Ablauf für die Spielleitung; steht nur im Lösungsbogen */
  instructions: string;
  /** Was vorbereitet werden muss */
  materials: string;
  scoring: ActionScoring;
  /** Einheit des Messwerts, z. B. „s“ oder „Töne“ */
  unit: string;
}

export type Question = ChoiceQuestion | TextQuestion | EstimateQuestion | ActionQuestion;
export type QuestionType = Question['type'];

export const QUESTION_TYPES: readonly { value: QuestionType; label: string; short: string }[] = [
  { value: 'choice', label: 'Multiple Choice', short: 'MC' },
  { value: 'text', label: 'Freitext', short: 'Freitext' },
  { value: 'estimate', label: 'Schätzfrage', short: 'Schätzen' },
  { value: 'action', label: 'Aktionsaufgabe', short: 'Aktion' },
];

export function typeLabel(question: Question, short = false): string {
  const type = QUESTION_TYPES.find((t) => t.value === question.type);
  return (short ? type?.short : type?.label) ?? '';
}

/** Wie eine Aktionsaufgabe gewertet wird, mit Einheit des Messwerts */
export function scoringLabel(question: ActionQuestion): string {
  const label = ACTION_SCORINGS.find((s) => s.value === question.scoring)?.label ?? '';
  return question.unit && question.scoring !== 'jury' ? `${label}, in ${question.unit}` : label;
}

/** Fragen, deren Punkte vom Platz unter den Gruppen abhängen */
export function isRanked(question: Question): boolean {
  return (
    question.type === 'estimate' || (question.type === 'action' && question.scoring !== 'jury')
  );
}

export interface Catalog {
  categories: Category[];
  questions: Question[];
}

/**
 * Bewertung einer Frage für eine Gruppe. Multiple Choice: Index der angekreuzten Antwort in der Reihenfolge des
 * Katalogs, `-1` für „nichts oder mehrere angekreuzt“. Freitext: Anteil der Punkte (0, 0,5 oder 1).
 * Schätzfrage und Aktion mit Messwert: der Wert. Aktion mit Jury: die Punkte.
 * `null` heißt „keine Angabe“ (0 Punkte). Fehlt der Eintrag, ist die Frage noch nicht ausgewertet.
 */
export type GroupAnswers = Record<string, number | null>;

export interface Quiz {
  id: string;
  title: string;
  /** z. B. Anlass oder Ort, steht unter dem Titel */
  subtitle: string;
  /** ISO-Datum (yyyy-mm-dd) */
  date: string;
  createdAt: string;
  groupCount: number;
  /** Namen, die die Gruppen auf ihren Bogen geschrieben haben; Schlüssel ist die Gruppennummer. */
  groupNames: Record<number, string>;
  /** Jede Gruppe bekommt die Antworten der Multiple-Choice-Fragen in eigener Reihenfolge (gegen Abschreiben). */
  shuffleOptions: boolean;
  /** Startwert für das Mischen; bleibt fest, damit nachgedruckte Bögen gleich aussehen. */
  seed: number;
  /** Kategorie über den Fragen auf dem Antwortbogen anzeigen */
  showCategories: boolean;
  /** Kopie der Fragen: Spätere Änderungen am Katalog ändern ein gedrucktes Quiz nicht. */
  questions: Question[];
  /** Namen der Kategorien zum Zeitpunkt der Zusammenstellung */
  categoryNames: Record<string, string>;
  /** Bewertungen je Gruppennummer */
  results: Record<number, GroupAnswers>;
  /** Schätzfrage, die bei Punktgleichheit entscheidet; leer = keine */
  tiebreakerId: string;
  /** Joker: Jede Gruppe kreuzt eine Kategorie an, deren Punkte doppelt zählen. */
  jokerEnabled: boolean;
  /** Gewählte Joker-Kategorie je Gruppennummer */
  jokers: Record<number, string>;
}

export const LETTERS = 'ABCDEFGH';

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function groupNumbers(quiz: Quiz): number[] {
  return Array.from({ length: quiz.groupCount }, (_, i) => i + 1);
}

export function groupLabel(quiz: Quiz, group: number): string {
  const name = quiz.groupNames[group]?.trim();
  return name ? `${group} · ${name}` : `Gruppe ${group}`;
}

/** Alle Antworten, die für eine Freitextfrage gelten. */
export function acceptedAnswers(question: TextQuestion): string[] {
  return [question.answer, ...question.alternatives].filter((a) => a.trim());
}

/** Kategorien, die im Quiz vorkommen, in der Reihenfolge ihrer ersten Frage */
export function quizCategories(quiz: Quiz): { id: string; name: string }[] {
  const ids = [...new Set(quiz.questions.map((q) => q.categoryId))];
  return ids.map((id) => ({ id, name: quiz.categoryNames[id] ?? 'Ohne Kategorie' }));
}

export function formatNumber(value: number): string {
  return value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

export function withUnit(value: number, unit: string): string {
  return unit ? `${formatNumber(value)} ${unit}` : formatNumber(value);
}
