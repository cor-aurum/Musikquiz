import { Component, computed, input, output } from '@angular/core';
import { LETTERS, Question, Quiz } from '../../quiz/model';
import { optionOrder } from '../../quiz/scoring';

/** Bis zu so vielen Punkten bekommt die Jury je Punkt einen Knopf, darüber ein Eingabefeld. */
const MAX_JURY_BUTTONS = 10;

/**
 * Eingabe der Antwort einer Gruppe auf eine Frage. Multiple Choice: Buchstaben wie auf dem Bogen der Gruppe.
 * Freitext: richtig, halb oder falsch. Jury-Aktion: Punkte. Schätzfrage und Aktion mit Messwert: Zahl.
 * Ein zweiter Klick auf einen gewählten Knopf nimmt die Eingabe zurück.
 */
@Component({
  selector: 'app-answer-input',
  template: `
    @switch (mode()) {
      @case ('choice') {
        <div class="buttons">
          @for (original of order(); track original; let pos = $index) {
            <button
              type="button"
              [class.picked]="value() === original"
              [class.right]="value() === original && original === correct()"
              [class.wrong]="value() === original && original !== correct()"
              [title]="optionText(original)"
              (click)="pick(original)"
            >
              {{ letters[pos] }}
            </button>
          }
          <button
            type="button"
            class="none"
            [class.picked]="value() === -1"
            [class.wrong]="value() === -1"
            title="Nichts oder mehrere angekreuzt"
            (click)="pick(-1)"
          >
            –
          </button>
        </div>
      }
      @case ('text') {
        <div class="buttons">
          <button
            type="button"
            [class.picked]="value() === 1"
            [class.right]="value() === 1"
            (click)="pick(1)"
            title="Richtig"
          >
            ✓
          </button>
          <button
            type="button"
            [class.picked]="value() === 0.5"
            [class.half]="value() === 0.5"
            (click)="pick(0.5)"
            title="Halb richtig"
          >
            ½
          </button>
          <button
            type="button"
            [class.picked]="value() === 0"
            [class.wrong]="value() === 0"
            (click)="pick(0)"
            title="Falsch oder leer"
          >
            ✗
          </button>
        </div>
      }
      @case ('jury') {
        <div class="buttons">
          @for (p of juryPoints(); track p) {
            <button
              type="button"
              [class.picked]="value() === p"
              [class.right]="value() === p && p === question().points"
              [class.half]="value() === p && p > 0 && p < question().points"
              [class.wrong]="value() === p && p === 0"
              (click)="pick(p)"
              [title]="p + ' Punkte'"
            >
              {{ p }}
            </button>
          }
        </div>
      }
      @default {
        <div class="buttons">
          <input
            type="number"
            step="any"
            [value]="value() ?? ''"
            (change)="setNumber($event)"
            [attr.aria-label]="mode() === 'juryInput' ? 'Punkte' : 'Wert'"
            [placeholder]="mode() === 'juryInput' ? 'Punkte' : 'Wert'"
          />
          @if (unit()) {
            <span class="unit">{{ unit() }}</span>
          }
          <button
            type="button"
            class="none"
            [class.picked]="value() === null"
            [class.wrong]="value() === null"
            title="Keine Angabe / nicht teilgenommen"
            (click)="pick(null)"
          >
            –
          </button>
        </div>
      }
    }
  `,
  styles: `
    .buttons {
      display: flex;
      align-items: center;
      gap: 0.3rem;
      flex-wrap: wrap;
    }
    button {
      min-width: 2.4rem;
      height: 2.4rem;
      border-radius: 8px;
      border: 1px solid var(--line);
      background: #fff;
      font: inherit;
      font-weight: 700;
      font-size: 1rem;
      cursor: pointer;
      &:hover {
        border-color: var(--navy-2);
      }
      &.none {
        color: var(--muted);
      }
      &.picked {
        color: #fff;
        border-color: transparent;
      }
      &.right {
        background: var(--green);
      }
      &.wrong {
        background: var(--red);
      }
      &.half {
        background: var(--brass);
      }
    }
    input {
      width: 7rem;
      height: 2.4rem;
      font-weight: 700;
      text-align: right;
    }
    .unit {
      color: var(--muted);
      min-width: 2rem;
    }
  `,
})
export class AnswerInput {
  readonly quiz = input.required<Quiz>();
  readonly group = input.required<number>();
  readonly question = input.required<Question>();
  readonly value = input<number | null | undefined>();
  readonly changed = output<number | null | undefined>();

  protected readonly letters = LETTERS;

  protected readonly mode = computed(() => {
    const q = this.question();
    if (q.type === 'action' && q.scoring === 'jury') {
      return q.points <= MAX_JURY_BUTTONS && Number.isInteger(q.points) ? 'jury' : 'juryInput';
    }
    return q.type === 'choice' || q.type === 'text' ? q.type : 'measure';
  });

  protected readonly order = computed(() =>
    optionOrder(this.quiz(), this.group(), this.question()),
  );

  protected readonly correct = computed(() => {
    const q = this.question();
    return q.type === 'choice' ? q.correct : -2;
  });

  protected readonly juryPoints = computed(() =>
    Array.from({ length: this.question().points + 1 }, (_, i) => i),
  );

  protected readonly unit = computed(() => {
    const q = this.question();
    if (this.mode() === 'juryInput') return 'P.';
    return q.type === 'estimate' || q.type === 'action' ? q.unit : '';
  });

  protected optionText(original: number): string {
    const q = this.question();
    return q.type === 'choice' ? q.options[original] : '';
  }

  protected pick(value: number | null): void {
    this.changed.emit(this.value() === value ? undefined : value);
  }

  protected setNumber(event: Event): void {
    const raw = (event.target as HTMLInputElement).value.trim();
    const number = Number(raw.replace(',', '.'));
    this.changed.emit(raw === '' || !Number.isFinite(number) ? undefined : number);
  }
}
