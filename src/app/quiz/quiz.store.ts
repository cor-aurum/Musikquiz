import { computed, Injectable } from '@angular/core';
import { parseQuestion } from './catalog-file';
import { newId, Question, Quiz } from './model';
import { randomSeed } from './random';
import { storedSignal } from './stored-signal';

/** Alle Quizze mit ihren Fragen und Auswertungen. */
@Injectable({ providedIn: 'root' })
export class QuizStore {
  private readonly all = storedSignal<Quiz[]>('musikquiz.quizzes', () => [], parseQuizzes);

  /** Neueste zuerst */
  readonly quizzes = computed(() =>
    [...this.all()].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
    ),
  );

  get(id: string): Quiz | undefined {
    return this.all().find((q) => q.id === id);
  }

  create(): Quiz {
    const quiz: Quiz = {
      id: newId('quiz'),
      title: 'Musikquiz',
      subtitle: '',
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      groupCount: 10,
      groupNames: {},
      shuffleOptions: true,
      seed: randomSeed(),
      showCategories: true,
      questions: [],
      categoryNames: {},
      results: {},
      tiebreakerId: '',
      jokerEnabled: false,
      jokers: {},
    };
    this.all.update((all) => [...all, quiz]);
    return quiz;
  }

  /** Kopie mit denselben Fragen, aber ohne Gruppennamen und Auswertung */
  duplicate(id: string): Quiz | undefined {
    const original = this.get(id);
    if (!original) return undefined;
    const copy: Quiz = {
      ...structuredClone(original),
      id: newId('quiz'),
      title: `${original.title} (Kopie)`,
      createdAt: new Date().toISOString(),
      seed: randomSeed(),
      groupNames: {},
      results: {},
      jokers: {},
    };
    this.all.update((all) => [...all, copy]);
    return copy;
  }

  update(id: string, change: (quiz: Quiz) => Quiz): void {
    this.all.update((all) => all.map((q) => (q.id === id ? change(q) : q)));
  }

  delete(id: string): void {
    this.all.update((all) => all.filter((q) => q.id !== id));
  }

  /** Kennungen aller Fragen, die in anderen Quizzen schon vorkamen */
  usedQuestionIds(exceptQuizId: string): Set<string> {
    return new Set(
      this.all()
        .filter((q) => q.id !== exceptQuizId)
        .flatMap((q) => q.questions.map((question) => question.id)),
    );
  }
}

function parseQuizzes(data: unknown): Quiz[] {
  if (!Array.isArray(data)) return [];
  return data
    .filter((q): q is Quiz => typeof q === 'object' && q !== null && typeof q.id === 'string')
    .map((q) => ({
      ...q,
      questions: (Array.isArray(q.questions) ? q.questions : [])
        .map(parseQuestion)
        .filter((question): question is Question => !!question),
      groupNames: q.groupNames ?? {},
      categoryNames: q.categoryNames ?? {},
      results: q.results ?? {},
      tiebreakerId: q.tiebreakerId ?? '',
      jokerEnabled: q.jokerEnabled ?? false,
      jokers: q.jokers ?? {},
    }));
}
