import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catalogToJson, parseCatalog } from '../../quiz/catalog-file';
import { CatalogStore } from '../../quiz/catalog.store';
import { downloadText, readJsonFile } from '../../quiz/files';
import {
  Category,
  DIFFICULTIES,
  LETTERS,
  newId,
  Question,
  QUESTION_TYPES,
  QuestionType,
  scoringLabel,
  typeLabel,
  withUnit,
} from '../../quiz/model';
import { QuestionEditor } from './question-editor';

type TypeFilter = 'all' | QuestionType;

@Component({
  selector: 'app-catalog',
  imports: [FormsModule, QuestionEditor],
  templateUrl: './catalog.html',
  styleUrl: './catalog.scss',
})
export class CatalogPage {
  protected readonly store = inject(CatalogStore);
  protected readonly letters = LETTERS;
  protected readonly difficulties = DIFFICULTIES;
  protected readonly types = QUESTION_TYPES;
  protected readonly typeLabel = typeLabel;
  protected readonly withUnit = withUnit;

  /** Gewählte Kategorie; leer = alle */
  protected readonly categoryId = signal('');
  protected readonly search = signal('');
  protected readonly type = signal<TypeFilter>('all');
  protected readonly difficulty = signal(0);

  protected readonly editing = signal<{ question: Question; isNew: boolean } | null>(null);
  protected readonly editingCategory = signal<Category | null>(null);

  protected readonly filtered = computed(() => {
    const search = this.search().trim().toLowerCase();
    return this.store
      .questions()
      .filter((q) => !this.categoryId() || q.categoryId === this.categoryId())
      .filter((q) => this.type() === 'all' || q.type === this.type())
      .filter((q) => !this.difficulty() || q.difficulty === this.difficulty())
      .filter((q) => !search || searchText(q).includes(search));
  });

  protected readonly scoringLabel = scoringLabel;
  protected readonly selectedCategory = computed(() =>
    this.store.categories().find((c) => c.id === this.categoryId()),
  );

  protected difficultyLabel(q: Question): string {
    return DIFFICULTIES.find((d) => d.value === q.difficulty)?.label ?? '';
  }

  protected newQuestion(): void {
    const categoryId = this.categoryId() || this.store.categories()[0]?.id || '';
    if (!categoryId) {
      alert('Bitte zuerst eine Kategorie anlegen.');
      return;
    }
    this.editing.set({
      isNew: true,
      question: {
        id: newId('q'),
        categoryId,
        type: 'choice',
        text: '',
        options: ['', '', '', ''],
        correct: 0,
        points: 1,
        difficulty: 2,
        explanation: '',
      },
    });
  }

  protected edit(question: Question): void {
    this.editing.set({ question, isNew: false });
  }

  protected duplicate(question: Question): void {
    this.editing.set({ question: { ...structuredClone(question), id: newId('q') }, isNew: true });
  }

  protected saveQuestion(question: Question): void {
    this.store.saveQuestion(question);
    this.editing.set(null);
  }

  protected deleteQuestion(question: Question): void {
    if (confirm(`Frage „${question.text}“ löschen?`)) this.store.deleteQuestion(question.id);
  }

  protected newCategory(): void {
    this.editingCategory.set({ id: newId('cat'), name: '', description: '' });
  }

  protected editCategory(category: Category): void {
    this.editingCategory.set({ ...category });
  }

  protected saveCategory(category: Category): void {
    if (!category.name.trim()) return;
    this.store.saveCategory({
      ...category,
      name: category.name.trim(),
      description: category.description.trim(),
    });
    this.editingCategory.set(null);
    this.categoryId.set(category.id);
  }

  protected deleteCategory(category: Category): void {
    const count = this.store.countByCategory().get(category.id) ?? 0;
    const message = count
      ? `Kategorie „${category.name}“ mit ${count} Fragen löschen?`
      : `Kategorie „${category.name}“ löschen?`;
    if (!confirm(message)) return;
    this.store.deleteCategory(category.id);
    if (this.categoryId() === category.id) this.categoryId.set('');
  }

  protected exportCatalog(): void {
    downloadText(
      `musikquiz-fragenkatalog-${new Date().toISOString().slice(0, 10)}.json`,
      catalogToJson(this.store.snapshot()),
    );
  }

  protected async importCatalog(event: Event): Promise<void> {
    try {
      const data = await readJsonFile(event);
      if (data === undefined) return;
      const imported = parseCatalog(data);
      const replace = confirm(
        `Die Datei enthält ${imported.categories.length} Kategorien und ${imported.questions.length} Fragen.\n\n` +
          'OK = den bisherigen Katalog ERSETZEN\nAbbrechen = zum bisherigen Katalog HINZUFÜGEN ' +
          '(gleiche Fragen werden aktualisiert)',
      );
      this.store.importCatalog(imported, replace);
    } catch (e) {
      alert(`Import fehlgeschlagen: ${e instanceof Error ? e.message : e}`);
    }
  }

  protected restoreDefaults(): void {
    const { categories, questions } = this.store.restoreDefaults();
    alert(
      categories + questions === 0
        ? 'Alle mitgelieferten Fragen sind bereits vorhanden.'
        : `${questions} Fragen und ${categories} Kategorien wiederhergestellt.`,
    );
  }
}

function searchText(q: Question): string {
  return [q.text, ...answerTexts(q), q.explanation].join(' ').toLowerCase();
}

function answerTexts(q: Question): string[] {
  switch (q.type) {
    case 'choice':
      return q.options;
    case 'text':
      return [q.answer, ...q.alternatives];
    case 'estimate':
      return [String(q.answer), q.unit];
    case 'action':
      return [q.instructions, q.materials];
  }
}
