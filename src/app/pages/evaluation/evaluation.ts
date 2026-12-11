import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  acceptedAnswers,
  groupNumbers,
  LETTERS,
  Question,
  Quiz,
  quizCategories,
  scoringLabel,
  withUnit,
} from '../../quiz/model';
import { QuizStore } from '../../quiz/quiz.store';
import {
  correctPosition,
  emptyAnswer,
  groupScore,
  isComplete,
  optionOrder,
  parseLetters,
  questionPoints,
} from '../../quiz/scoring';
import { downloadAnswerSheets } from '../../quiz/sheet-pdf';
import { AnswerInput } from './answer-input';

type Mode = 'group' | 'question';

@Component({
  selector: 'app-evaluation',
  imports: [FormsModule, RouterLink, AnswerInput],
  templateUrl: './evaluation.html',
  styleUrl: './evaluation.scss',
})
export class EvaluationPage {
  readonly id = input.required<string>();

  private readonly store = inject(QuizStore);
  protected readonly letters = LETTERS;

  protected readonly quiz = computed(() => this.store.get(this.id()));
  protected readonly mode = signal<Mode>('group');
  protected readonly group = signal(1);
  protected readonly questionIndex = signal(0);
  protected readonly quickInput = signal('');
  protected readonly quickMessage = signal('');

  protected readonly groups = computed(() => {
    const quiz = this.quiz();
    if (!quiz) return [];
    return groupNumbers(quiz).map((group) => ({
      group,
      name: quiz.groupNames[group] ?? '',
      score: groupScore(quiz, group),
      complete: isComplete(quiz, group),
    }));
  });

  protected readonly current = computed(() => this.groups().find((g) => g.group === this.group()));
  protected readonly question = computed(() => this.quiz()?.questions[this.questionIndex()]);

  /** Nummern der Multiple-Choice-Fragen, in der Reihenfolge der Schnelleingabe */
  protected readonly choiceNumbers = computed(() =>
    (this.quiz()?.questions ?? []).flatMap((q, i) => (q.type === 'choice' ? [i + 1] : [])),
  );

  /** Kategorien zur Wahl des Jokers */
  protected readonly jokerCategories = computed(() => {
    const quiz = this.quiz();
    return quiz ? quizCategories(quiz) : [];
  });

  protected answer(group: number, question: Question): number | null | undefined {
    return this.quiz()?.results[group]?.[question.id];
  }

  protected points(group: number, question: Question): number | undefined {
    const quiz = this.quiz();
    return quiz ? questionPoints(quiz, question, this.answer(group, question)) : undefined;
  }

  protected correctLetter(quiz: Quiz, group: number, question: Question): string {
    return LETTERS[correctPosition(quiz, group, question)] ?? '';
  }

  /** Lösung bzw. Wertung für alle Fragetypen außer Multiple Choice */
  protected solution(question: Question): string {
    switch (question.type) {
      case 'choice':
        return question.options[question.correct];
      case 'text':
        return acceptedAnswers(question).join(' / ');
      case 'estimate':
        return withUnit(question.answer, question.unit) + ' · nächste Schätzung gewinnt';
      case 'action':
        return scoringLabel(question);
    }
  }

  /** Text der gewählten Antwort, damit man sieht, was die Gruppe angekreuzt hat */
  protected pickedText(question: Question, value: number | null | undefined): string {
    if (question.type !== 'choice' || typeof value !== 'number' || value < 0) return '';
    return question.options[value] ?? '';
  }

  protected setAnswer(group: number, question: Question, value: number | null | undefined): void {
    this.store.update(this.id(), (quiz) => {
      const answers = { ...(quiz.results[group] ?? {}) };
      if (value === undefined) {
        delete answers[question.id];
      } else {
        answers[question.id] = value;
      }
      return { ...quiz, results: { ...quiz.results, [group]: answers } };
    });
  }

  protected setJoker(group: number, categoryId: string): void {
    this.store.update(this.id(), (quiz) => ({
      ...quiz,
      jokers: { ...quiz.jokers, [group]: categoryId },
    }));
  }

  protected setGroupName(group: number, name: string): void {
    this.store.update(this.id(), (quiz) => ({
      ...quiz,
      groupNames: { ...quiz.groupNames, [group]: name },
    }));
  }

  protected selectGroup(group: number): void {
    this.group.set(group);
    this.quickInput.set('');
    this.quickMessage.set('');
  }

  protected step(direction: -1 | 1): void {
    const quiz = this.quiz();
    if (!quiz) return;
    if (this.mode() === 'group') {
      const next = this.group() + direction;
      if (next >= 1 && next <= quiz.groupCount) this.selectGroup(next);
    } else {
      const next = this.questionIndex() + direction;
      if (next >= 0 && next < quiz.questions.length) this.questionIndex.set(next);
    }
  }

  /** Trägt die Buchstaben der Schnelleingabe der Reihe nach bei den Multiple-Choice-Fragen ein. */
  protected applyQuickInput(): void {
    const quiz = this.quiz();
    if (!quiz) return;
    const group = this.group();
    const positions = parseLetters(this.quickInput());
    const choice = quiz.questions.filter((q) => q.type === 'choice');
    let applied = 0;
    positions.slice(0, choice.length).forEach((position, i) => {
      const question = choice[i];
      const order = optionOrder(quiz, group, question);
      if (position === null || position >= order.length) return;
      this.setAnswer(group, question, position < 0 ? -1 : order[position]);
      applied++;
    });
    const ignored = positions.length - applied;
    this.quickMessage.set(
      `${applied} von ${choice.length} Multiple-Choice-Antworten eingetragen` +
        (ignored > 0 ? `, ${ignored} Zeichen ignoriert.` : '.'),
    );
  }

  /** Setzt alle noch offenen Antworten der Gruppe auf „falsch“, z. B. für leere Felder. */
  protected markOpenAsWrong(): void {
    const quiz = this.quiz();
    if (!quiz) return;
    const group = this.group();
    for (const question of quiz.questions) {
      if (this.answer(group, question) === undefined) {
        this.setAnswer(group, question, emptyAnswer(question));
      }
    }
  }

  protected async reprint(): Promise<void> {
    const quiz = this.quiz();
    if (quiz) await downloadAnswerSheets(quiz, [this.group()]);
  }
}
