import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CatalogStore } from '../../quiz/catalog.store';
import { groupNumbers, Quiz } from '../../quiz/model';
import { QuizStore } from '../../quiz/quiz.store';
import { isComplete } from '../../quiz/scoring';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe],
  template: `
    <div class="page">
      <section class="hero card">
        <div>
          <h1>Musikquiz für große Gruppen</h1>
          <p>
            Quiz aus dem Fragenkatalog zusammenstellen, für jede Gruppe einen Antwortbogen als PDF
            drucken und die ausgefüllten Bögen hier schnell auswerten – mit Rangliste zum Aufdecken
            auf dem Beamer.
          </p>
          <ol class="steps">
            <li><strong>Zusammenstellen</strong> – Fragen ziehen oder einzeln auswählen</li>
            <li><strong>Drucken</strong> – Antwortbögen je Gruppe und Lösungsbogen</li>
            <li><strong>Auswerten</strong> – Kreuze und Freitexte eintragen</li>
            <li><strong>Siegerehrung</strong> – Rangliste Platz für Platz aufdecken</li>
          </ol>
          <div class="row">
            <button class="btn brass" type="button" (click)="create()">+ Neues Quiz</button>
            <a class="btn" routerLink="/katalog"
              >Fragenkatalog ({{ catalog.questions().length }} Fragen)</a
            >
          </div>
        </div>
        <div class="hero-art" aria-hidden="true">🎺</div>
      </section>

      <h2 class="list-title">Deine Quizze</h2>
      @for (quiz of store.quizzes(); track quiz.id) {
        <article class="card quiz">
          <div class="quiz-main">
            <a class="quiz-title" [routerLink]="['/quiz', quiz.id]">{{ quiz.title }}</a>
            <div class="muted small">
              {{ quiz.date | date: 'dd.MM.yyyy' }}
              @if (quiz.subtitle) {
                · {{ quiz.subtitle }}
              }
              · {{ quiz.questions.length }} Fragen · {{ quiz.groupCount }} Gruppen
            </div>
            <div
              class="progress"
              [title]="evaluated(quiz) + ' von ' + quiz.groupCount + ' Gruppen ausgewertet'"
            >
              <span [style.width.%]="(evaluated(quiz) / quiz.groupCount) * 100"></span>
            </div>
            <div class="muted small">
              {{ evaluated(quiz) }} von {{ quiz.groupCount }} Gruppen vollständig ausgewertet
            </div>
          </div>
          <div class="row actions">
            <a class="btn sm" [routerLink]="['/quiz', quiz.id]">Zusammenstellen & Drucken</a>
            <a class="btn sm" [routerLink]="['/quiz', quiz.id, 'auswertung']">Auswerten</a>
            <a class="btn sm" [routerLink]="['/quiz', quiz.id, 'rangliste']">Rangliste</a>
            <button
              class="btn sm ghost"
              type="button"
              (click)="duplicate(quiz)"
              title="Kopie mit denselben Fragen"
            >
              Kopieren
            </button>
            <button class="btn sm ghost danger" type="button" (click)="remove(quiz)">
              Löschen
            </button>
          </div>
        </article>
      } @empty {
        <div class="card empty">
          Noch kein Quiz angelegt.
          <div>
            <button class="btn primary" type="button" (click)="create()">+ Neues Quiz</button>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .hero {
      display: flex;
      gap: 2rem;
      align-items: center;
      padding: 1.6rem 1.8rem;
      background: linear-gradient(120deg, #fff 55%, var(--brass-light));
      p {
        max-width: 60ch;
      }
    }
    .hero-art {
      font-size: 7rem;
      margin-left: auto;
      filter: drop-shadow(0 6px 10px rgb(0 0 0 / 15%));
    }
    .steps {
      padding-left: 1.2rem;
      margin: 0 0 1.2rem;
      li {
        margin: 0.2rem 0;
      }
    }
    .list-title {
      margin-top: 2rem;
    }
    .quiz {
      display: flex;
      flex-wrap: wrap;
      gap: 1rem;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.75rem;
    }
    .quiz-main {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      min-width: 260px;
    }
    .quiz-title {
      font-size: 1.15rem;
      font-weight: 700;
      text-decoration: none;
      color: var(--navy);
    }
    .progress {
      height: 6px;
      width: 260px;
      background: #ecebf2;
      border-radius: 99px;
      overflow: hidden;
      span {
        display: block;
        height: 100%;
        background: var(--green);
      }
    }
    @media (max-width: 700px) {
      .hero-art {
        display: none;
      }
    }
  `,
})
export class HomePage {
  protected readonly store = inject(QuizStore);
  protected readonly catalog = inject(CatalogStore);
  private readonly router = inject(Router);

  protected evaluated(quiz: Quiz): number {
    if (quiz.questions.length === 0) return 0;
    return groupNumbers(quiz).filter((g) => isComplete(quiz, g)).length;
  }

  protected create(): void {
    const quiz = this.store.create();
    this.router.navigate(['/quiz', quiz.id]);
  }

  protected duplicate(quiz: Quiz): void {
    const copy = this.store.duplicate(quiz.id);
    if (copy) this.router.navigate(['/quiz', copy.id]);
  }

  protected remove(quiz: Quiz): void {
    if (confirm(`Quiz „${quiz.title}“ samt Auswertung löschen?`)) this.store.delete(quiz.id);
  }
}
