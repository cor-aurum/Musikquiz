import { ActionScoring, Catalog, Category, Difficulty, Question } from './model';

/** Format der Exportdatei; steigt, wenn sich der Aufbau ändert. */
export const CATALOG_FORMAT = 'musikquiz-katalog';
export const CATALOG_VERSION = 1;

export function catalogToJson(catalog: Catalog): string {
  return JSON.stringify({ format: CATALOG_FORMAT, version: CATALOG_VERSION, ...catalog }, null, 2);
}

/**
 * Prüft einen Katalog aus dem Speicher oder einer Datei und ergänzt fehlende Felder. Fragen, die sich nicht
 * lesen lassen, fallen weg.
 * @throws Error, wenn die Daten gar kein Katalog sind
 */
export function parseCatalog(data: unknown): Catalog {
  if (!isObject(data) || !Array.isArray(data['categories']) || !Array.isArray(data['questions'])) {
    throw new Error('Die Datei enthält keinen Fragenkatalog.');
  }
  const categories = data['categories'].map(parseCategory).filter((c): c is Category => !!c);
  const questions = data['questions'].map(parseQuestion).filter((q): q is Question => !!q);
  return { categories, questions };
}

function parseCategory(raw: unknown): Category | null {
  if (!isObject(raw) || !text(raw['id']) || !text(raw['name'])) return null;
  return { id: text(raw['id']), name: text(raw['name']), description: text(raw['description']) };
}

export function parseQuestion(raw: unknown): Question | null {
  if (!isObject(raw) || !text(raw['id']) || !text(raw['text'])) return null;
  const base = {
    id: text(raw['id']),
    categoryId: text(raw['categoryId']),
    text: text(raw['text']),
    points: nonNegativeNumber(raw['points'], 1),
    difficulty: difficulty(raw['difficulty']),
    explanation: text(raw['explanation']),
  };
  if (raw['type'] === 'choice') {
    const options = Array.isArray(raw['options']) ? raw['options'].map(text).filter(Boolean) : [];
    const correct = Number(raw['correct']);
    if (
      options.length < 2 ||
      !Number.isInteger(correct) ||
      correct < 0 ||
      correct >= options.length
    ) {
      return null;
    }
    return { ...base, type: 'choice', options, correct };
  }
  if (raw['type'] === 'text' && text(raw['answer'])) {
    const alternatives = Array.isArray(raw['alternatives'])
      ? raw['alternatives'].map(text).filter(Boolean)
      : [];
    const lines = Math.min(Math.round(positiveNumber(raw['lines'], 1)), 8);
    return { ...base, type: 'text', answer: text(raw['answer']), alternatives, lines };
  }
  const answer = raw['answer'];
  if (raw['type'] === 'estimate' && typeof answer === 'number' && Number.isFinite(answer)) {
    return { ...base, type: 'estimate', answer, unit: text(raw['unit']) };
  }
  if (raw['type'] === 'action') {
    return {
      ...base,
      type: 'action',
      instructions: text(raw['instructions']),
      materials: text(raw['materials']),
      scoring: actionScoring(raw['scoring']),
      unit: text(raw['unit']),
    };
  }
  return null;
}

function actionScoring(value: unknown): ActionScoring {
  return value === 'lowest' || value === 'highest' ? value : 'jury';
}

function nonNegativeNumber(value: unknown, fallback: number): number {
  const number = Number(value);
  return value !== null && value !== '' && Number.isFinite(number) && number >= 0
    ? number
    : fallback;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function positiveNumber(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function difficulty(value: unknown): Difficulty {
  return value === 1 || value === 3 ? value : 2;
}
