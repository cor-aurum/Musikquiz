import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CatalogStore } from '../../quiz/catalog.store';
import { drawQuestions } from '../../quiz/draw';
import {
  DIFFICULTIES,
  Difficulty,
  Question,
  QUESTION_TYPES,
  Quiz,
  typeLabel,
} from '../../quiz/model';
import { QuizStore } from '../../quiz/quiz.store';
import { maxPoints } from '../../quiz/scoring';
import { downloadAnswerSheets, downloadSolutions } from '../../quiz/sheet-pdf';

const DEFAULT_PER_CATEGORY = 3;

@Component({
  selector: 'app-setup',
  imports: [FormsModule, RouterLink],
  templateUrl: './setup.html',
  styleUrl: './setup.scss',
})
export class SetupPage {
  readonly id = input.required<string>();

  private readonly store = inject(QuizStore);
  protected readonly catalog = inject(CatalogStore);
  protected readonly difficulties = DIFFICULTIES;

  protected readonly quiz = computed(() => this.store.get(this.id()));

  /** Fragen je Kategorie für „Fragen ziehen“ */
  protected readonly counts = signal<Record<string, number>>({});
  protected readonly drawDifficulties = signal<Difficulty[]>([1, 2, 3]);
  protected readonly avoidUsed = signal(true);
  protected readonly pickerSearch = signal('');
  protected readonly pickerCategory = signal('');
  protected readonly busy = signal(false);

  protected readonly selectedIds = computed(() => new Set(this.quiz()?.questions.map((q) => q.id)));
  protected readonly totalPoints = computed(() => maxPoints(this.quiz()?.questions ?? []));
  protected readonly typeLabel = typeLabel;
  protected readonly typeCounts = computed(() => {
    const questions = this.quiz()?.questions ?? [];
    return QUESTION_TYPES.map((t) => ({
      label: t.label,
      count: questions.filter((q) => q.type === t.value).length,
    })).filter((t) => t.count > 0);
  });
  /** Schätzfragen des Quizzes mit ihrer Nummer, zur Wahl der Stichfrage */
  protected readonly estimates = computed(() =>
    (this.quiz()?.questions ?? [])
      .map((question, i) => ({ question, number: i + 1 }))
      .filter((e) => e.question.type === 'estimate'),
  );
  protected readonly hasResults = computed(() =>
    Object.values(this.quiz()?.results ?? {}).some((answers) => Object.keys(answers).length > 0),
  );
  protected readonly drawTotal = computed(() =>
    Object.values(this.counts()).reduce((sum, n) => sum + (n || 0), 0),
  );

  /** Fragen des Katalogs, die man noch einzeln hinzufügen kann */
  protected readonly available = computed(() => {
    const search = this.pickerSearch().trim().toLowerCase();
    return this.catalog
      .questions()
      .filter((q) => !this.selectedIds().has(q.id))
      .filter((q) => !this.pickerCategory() || q.categoryId === this.pickerCategory())
      .filter((q) => !search || q.text.toLowerCase().includes(search));
  });

  /** Wie viele Fragen im Katalog sich von ihrer Kopie im Quiz unterscheiden */
  protected readonly outdated = computed(() => {
    const catalog = new Map(this.catalog.questions().map((q) => [q.id, q]));
    return (this.quiz()?.questions ?? []).filter((q) => {
      const current = catalog.get(q.id);
      return current && JSON.stringify(current) !== JSON.stringify(q);
    }).length;
  });

  constructor() {
    // Neue Kategorien bekommen den Standardwert, bestehende Eingaben bleiben.
    effect(() => {
      const categories = this.catalog.categories();
      this.counts.update((counts) =>
        Object.fromEntries(categories.map((c) => [c.id, counts[c.id] ?? DEFAULT_PER_CATEGORY])),
      );
    });
  }

  protected set<K extends keyof Quiz>(key: K, value: Quiz[K]): void {
    this.change((q) => ({ ...q, [key]: value }));
  }

  protected setGroupCount(value: number): void {
    const count = Math.min(Math.max(Math.round(value) || 1, 1), 200);
    this.set('groupCount', count);
  }

  protected setCount(categoryId: string, value: number): void {
    this.counts.update((c) => ({ ...c, [categoryId]: Math.max(0, Math.round(value) || 0) }));
  }

  protected toggleDifficulty(d: Difficulty, on: boolean): void {
    this.drawDifficulties.update((list) => (on ? [...list, d] : list.filter((x) => x !== d)));
  }

  protected draw(replace: boolean): void {
    const quiz = this.quiz();
    if (!quiz) return;
    if (replace && quiz.questions.length > 0 && !confirm('Die bisherige Auswahl ersetzen?')) return;
    const keep = replace ? [] : quiz.questions;
    const avoid = new Set([
      ...(this.avoidUsed() ? this.store.usedQuestionIds(quiz.id) : []),
      ...keep.map((q) => q.id),
    ]);
    const candidates = this.catalog.questions().filter((q) => !keep.some((k) => k.id === q.id));
    const drawn = drawQuestions(this.catalog.categories(), candidates, {
      counts: this.counts(),
      difficulties: this.drawDifficulties(),
      avoid,
    });
    this.setQuestions(replace ? drawn : this.sortByCategory([...keep, ...drawn]));
  }

  protected add(question: Question): void {
    this.setQuestions([...(this.quiz()?.questions ?? []), structuredClone(question)]);
  }

  protected remove(index: number): void {
    this.setQuestions((this.quiz()?.questions ?? []).filter((_, i) => i !== index));
  }

  protected move(index: number, direction: -1 | 1): void {
    const questions = [...(this.quiz()?.questions ?? [])];
    const to = index + direction;
    if (to < 0 || to >= questions.length) return;
    [questions[index], questions[to]] = [questions[to], questions[index]];
    this.setQuestions(questions);
  }

  protected sortQuestions(): void {
    this.setQuestions(this.sortByCategory(this.quiz()?.questions ?? []));
  }

  protected clearQuestions(): void {
    if (confirm('Alle Fragen aus diesem Quiz entfernen?')) this.setQuestions([]);
  }

  /** Übernimmt Änderungen aus dem Katalog in die Fragen dieses Quizzes. */
  protected refreshFromCatalog(): void {
    const catalog = new Map(this.catalog.questions().map((q) => [q.id, q]));
    this.setQuestions(
      (this.quiz()?.questions ?? []).map((q) => structuredClone(catalog.get(q.id) ?? q)),
    );
  }

  protected async downloadSheets(): Promise<void> {
    await this.withBusy(() => downloadAnswerSheets(this.quiz()!));
  }

  protected async downloadSolutions(): Promise<void> {
    await this.withBusy(() => downloadSolutions(this.quiz()!));
  }

  protected categoryName(question: Question): string {
    return (
      this.quiz()?.categoryNames[question.categoryId] ??
      this.catalog.categoryNames()[question.categoryId] ??
      '–'
    );
  }

  private setQuestions(questions: Question[]): void {
    this.change((q) => ({
      ...q,
      questions,
      categoryNames: { ...q.categoryNames, ...this.catalog.categoryNames() },
      tiebreakerId: tiebreakerFor(q, questions),
    }));
  }

  private sortByCategory(questions: Question[]): Question[] {
    const order = this.catalog.categories().map((c) => c.id);
    const rank = (q: Question) => {
      const index = order.indexOf(q.categoryId);
      return index < 0 ? order.length : index;
    };
    return [...questions].sort((a, b) => rank(a) - rank(b));
  }

  private change(update: (quiz: Quiz) => Quiz): void {
    this.store.update(this.id(), update);
  }

  private async withBusy(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } finally {
      this.busy.set(false);
    }
  }
}

/**
 * Stichfrage nach einer Änderung der Fragen: Die bisherige bleibt, solange sie noch dabei ist. Kommt die erste
 * Schätzfrage dazu, wird sie automatisch Stichfrage.
 */
function tiebreakerFor(quiz: Quiz, questions: Question[]): string {
  if (questions.some((q) => q.id === quiz.tiebreakerId)) return quiz.tiebreakerId;
  const hadEstimate = quiz.questions.some((q) => q.type === 'estimate');
  const first = questions.find((q) => q.type === 'estimate');
  return !hadEstimate && first ? first.id : '';
}
