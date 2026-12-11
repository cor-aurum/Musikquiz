import { Component, computed, HostListener, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { downloadText } from '../../quiz/files';
import { formatNumber } from '../../quiz/model';
import { QuizStore } from '../../quiz/quiz.store';
import { GroupScore, ranking } from '../../quiz/scoring';
import { slug } from '../../quiz/sheet-pdf';

const MEDALS = ['🥇', '🥈', '🥉'];

@Component({
  selector: 'app-ranking',
  imports: [RouterLink],
  templateUrl: './ranking.html',
  styleUrl: './ranking.scss',
})
export class RankingPage {
  readonly id = input.required<string>();

  private readonly store = inject(QuizStore);
  protected readonly quiz = computed(() => this.store.get(this.id()));
  protected readonly ranking = computed(() => {
    const quiz = this.quiz();
    return quiz ? ranking(quiz) : [];
  });
  /** Kategorien mit ihrer Höchstpunktzahl ohne Joker */
  protected readonly categories = computed(() =>
    (this.ranking()[0]?.byCategory ?? []).map((c) => ({ ...c, max: c.joker ? c.max / 2 : c.max })),
  );
  /** Die Stichfrage, falls eine Schätzfrage dafür gewählt ist */
  protected readonly tiebreaker = computed(() => {
    const quiz = this.quiz();
    const question = quiz?.questions.find((q) => q.id === quiz.tiebreakerId);
    return question?.type === 'estimate' ? question : undefined;
  });
  /** Ob die Stichfrage bei gleicher Punktzahl über einen Platz entschieden hat */
  protected readonly tiebreakUsed = computed(() =>
    this.ranking().some(
      (r, i, all) => i > 0 && all[i - 1].points === r.points && all[i - 1].rank !== r.rank,
    ),
  );
  protected readonly incomplete = computed(
    () => this.ranking().filter((r) => r.evaluated < (this.quiz()?.questions.length ?? 0)).length,
  );

  /** Präsentation: wie viele Plätze von hinten schon aufgedeckt sind; `null` = Präsentation aus */
  protected readonly revealed = signal<number | null>(null);
  protected readonly shown = computed(() => {
    const count = this.revealed() ?? 0;
    return this.ranking().slice(Math.max(this.ranking().length - count, 0));
  });

  protected medal(score: GroupScore): string {
    return MEDALS[score.rank - 1] ?? '';
  }

  protected percent(score: GroupScore): number {
    return score.max ? Math.round((score.points / score.max) * 100) : 0;
  }

  protected tiebreakText(score: GroupScore): string {
    return score.tiebreak === undefined ? '–' : '±' + formatNumber(score.tiebreak);
  }

  protected label(score: GroupScore): string {
    return score.name || `Gruppe ${score.group}`;
  }

  protected startPresentation(): void {
    this.revealed.set(0);
    document.documentElement.requestFullscreen?.().catch(() => undefined);
  }

  protected stopPresentation(): void {
    this.revealed.set(null);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
  }

  protected revealNext(): void {
    this.revealed.update((n) => Math.min((n ?? 0) + 1, this.ranking().length));
  }

  protected revealPrevious(): void {
    this.revealed.update((n) => Math.max((n ?? 0) - 1, 0));
  }

  @HostListener('document:keydown', ['$event'])
  protected onKey(event: KeyboardEvent): void {
    if (this.revealed() === null) return;
    if (event.key === ' ' || event.key === 'ArrowRight' || event.key === 'Enter') {
      event.preventDefault();
      this.revealNext();
    } else if (event.key === 'ArrowLeft' || event.key === 'Backspace') {
      this.revealPrevious();
    } else if (event.key === 'Escape') {
      this.stopPresentation();
    }
  }

  protected print(): void {
    window.print();
  }

  protected exportCsv(): void {
    const quiz = this.quiz();
    if (!quiz) return;
    const header = [
      'Platz',
      'Gruppe',
      'Name',
      'Punkte',
      'Maximum',
      ...this.categories().map((c) => c.name),
      'Joker',
      ...(this.tiebreaker() ? ['Abstand Stichfrage'] : []),
    ];
    const rows = this.ranking().map((r) => [
      r.rank,
      r.group,
      r.name,
      r.points,
      r.max,
      ...r.byCategory.map((c) => c.points),
      r.byCategory.find((c) => c.joker)?.name ?? '',
      ...(this.tiebreaker() ? [r.tiebreak ?? ''] : []),
    ]);
    const csv = [header, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace('.', ',').replace(/"/g, '""')}"`).join(';'),
      )
      .join('\r\n');
    downloadText(`${slug(quiz.title)}-ergebnisse.csv`, '﻿' + csv, 'text/csv;charset=utf-8');
  }
}
