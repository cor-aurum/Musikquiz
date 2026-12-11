import { Component, computed, input, OnInit, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ACTION_SCORINGS,
  ActionScoring,
  Category,
  DIFFICULTIES,
  Difficulty,
  LETTERS,
  Question,
  QUESTION_TYPES,
  QuestionType,
} from '../../quiz/model';

/** Bearbeitbare Fassung einer Frage; enthält die Felder aller Fragetypen, damit ein Typwechsel nichts verliert. */
interface Draft {
  id: string;
  categoryId: string;
  type: QuestionType;
  text: string;
  points: number;
  difficulty: Difficulty;
  explanation: string;
  options: string[];
  correct: number;
  answer: string;
  alternatives: string;
  lines: number;
  estimate: number | null;
  unit: string;
  instructions: string;
  materials: string;
  scoring: ActionScoring;
}

function toDraft(q: Question): Draft {
  return {
    id: q.id,
    categoryId: q.categoryId,
    type: q.type,
    text: q.text,
    points: q.points,
    difficulty: q.difficulty,
    explanation: q.explanation,
    options: q.type === 'choice' ? [...q.options] : ['', '', '', ''],
    correct: q.type === 'choice' ? q.correct : 0,
    answer: q.type === 'text' ? q.answer : '',
    alternatives: q.type === 'text' ? q.alternatives.join('\n') : '',
    lines: q.type === 'text' ? q.lines : 1,
    estimate: q.type === 'estimate' ? q.answer : null,
    unit: q.type === 'estimate' || q.type === 'action' ? q.unit : '',
    instructions: q.type === 'action' ? q.instructions : '',
    materials: q.type === 'action' ? q.materials : '',
    scoring: q.type === 'action' ? q.scoring : 'jury',
  };
}

@Component({
  selector: 'app-question-editor',
  imports: [FormsModule],
  templateUrl: './question-editor.html',
  styleUrl: './question-editor.scss',
})
export class QuestionEditor implements OnInit {
  readonly question = input.required<Question>();
  readonly categories = input.required<readonly Category[]>();
  readonly isNew = input(false);
  readonly saved = output<Question>();
  readonly cancelled = output<void>();

  protected readonly difficulties = DIFFICULTIES;
  protected readonly types = QUESTION_TYPES;
  protected readonly scorings = ACTION_SCORINGS;
  protected readonly letters = LETTERS;
  protected draft!: Draft;
  protected readonly error = signal('');
  protected readonly title = computed(() => (this.isNew() ? 'Neue Frage' : 'Frage bearbeiten'));

  ngOnInit(): void {
    this.draft = toDraft(this.question());
  }

  protected addOption(): void {
    if (this.draft.options.length < LETTERS.length) this.draft.options.push('');
  }

  protected removeOption(index: number): void {
    this.draft.options.splice(index, 1);
    if (this.draft.correct >= index && this.draft.correct > 0) this.draft.correct--;
  }

  protected save(): void {
    const result = this.build();
    if (typeof result === 'string') {
      this.error.set(result);
    } else {
      this.saved.emit(result);
    }
  }

  /** Baut die Frage aus dem Entwurf oder liefert den Grund, warum das nicht geht. */
  private build(): Question | string {
    const d = this.draft;
    if (!d.text.trim()) return 'Bitte den Fragetext eingeben.';
    if (!d.categoryId) return 'Bitte eine Kategorie wählen.';
    switch (d.type) {
      case 'choice':
        return this.buildChoice();
      case 'text':
        return this.buildText();
      case 'estimate':
        return this.buildEstimate();
      case 'action':
        return this.buildAction();
    }
  }

  private base() {
    const d = this.draft;
    const points = Number(d.points);
    return {
      id: d.id,
      categoryId: d.categoryId,
      text: d.text.trim(),
      points: Number.isFinite(points) && points >= 0 ? points : 1,
      difficulty: Number(d.difficulty) as Difficulty,
      explanation: d.explanation.trim(),
    };
  }

  private buildChoice(): Question | string {
    const d = this.draft;
    const filled = d.options.map((o, i) => ({ text: o.trim(), correct: i === d.correct }));
    const options = filled.filter((o) => o.text);
    if (options.length < 2) return 'Eine Multiple-Choice-Frage braucht mindestens zwei Antworten.';
    const correct = options.findIndex((o) => o.correct);
    if (correct < 0) return 'Bitte die richtige Antwort markieren (sie darf nicht leer sein).';
    return { ...this.base(), type: 'choice', options: options.map((o) => o.text), correct };
  }

  private buildText(): Question | string {
    const d = this.draft;
    if (!d.answer.trim()) return 'Bitte die richtige Antwort eingeben.';
    return {
      ...this.base(),
      type: 'text',
      answer: d.answer.trim(),
      alternatives: d.alternatives
        .split('\n')
        .map((a) => a.trim())
        .filter(Boolean),
      lines: Math.min(Math.max(Math.round(d.lines) || 1, 1), 8),
    };
  }

  private buildEstimate(): Question | string {
    const d = this.draft;
    if (d.estimate === null || !Number.isFinite(Number(d.estimate))) {
      return 'Bitte die richtige Zahl eingeben.';
    }
    return { ...this.base(), type: 'estimate', answer: Number(d.estimate), unit: d.unit.trim() };
  }

  private buildAction(): Question {
    const d = this.draft;
    return {
      ...this.base(),
      type: 'action',
      instructions: d.instructions.trim(),
      materials: d.materials.trim(),
      scoring: d.scoring,
      unit: d.scoring === 'jury' ? '' : d.unit.trim(),
    };
  }
}
