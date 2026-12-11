import { computed, Injectable } from '@angular/core';
import { parseCatalog } from './catalog-file';
import { DEFAULT_PREFIX, defaultCatalog } from './default-catalog';
import { Catalog, Category, Question } from './model';
import { storedSignal } from './stored-signal';

export interface ImportSummary {
  categories: number;
  questions: number;
}

/** Der Fragenkatalog: mitgelieferte und eigene Fragen, gegliedert nach Kategorien. */
@Injectable({ providedIn: 'root' })
export class CatalogStore {
  private readonly catalog = storedSignal<Catalog>(
    'musikquiz.catalog',
    defaultCatalog,
    parseCatalog,
  );

  readonly categories = computed(() => this.catalog().categories);
  readonly questions = computed(() => this.catalog().questions);
  readonly snapshot = this.catalog.asReadonly();

  readonly categoryNames = computed(
    () =>
      Object.fromEntries(this.categories().map((c) => [c.id, c.name])) as Record<string, string>,
  );

  readonly countByCategory = computed(() => {
    const counts = new Map<string, number>();
    for (const q of this.questions()) counts.set(q.categoryId, (counts.get(q.categoryId) ?? 0) + 1);
    return counts;
  });

  saveCategory(category: Category): void {
    this.catalog.update((c) => ({ ...c, categories: upsert(c.categories, category) }));
  }

  /** Löscht die Kategorie samt ihren Fragen. */
  deleteCategory(id: string): void {
    this.catalog.update((c) => ({
      categories: c.categories.filter((cat) => cat.id !== id),
      questions: c.questions.filter((q) => q.categoryId !== id),
    }));
  }

  moveCategory(id: string, direction: -1 | 1): void {
    this.catalog.update((c) => ({ ...c, categories: move(c.categories, id, direction) }));
  }

  saveQuestion(question: Question): void {
    this.catalog.update((c) => ({ ...c, questions: upsert(c.questions, question) }));
  }

  deleteQuestion(id: string): void {
    this.catalog.update((c) => ({ ...c, questions: c.questions.filter((q) => q.id !== id) }));
  }

  /** Ergänzt mitgelieferte Kategorien und Fragen, die gelöscht wurden. Geänderte bleiben, wie sie sind. */
  restoreDefaults(): ImportSummary {
    const missing = this.withoutExisting(defaultCatalog());
    this.add(missing);
    return { categories: missing.categories.length, questions: missing.questions.length };
  }

  /** Übernimmt einen importierten Katalog. Gleiche Kennungen überschreiben vorhandene Einträge. */
  importCatalog(imported: Catalog, replace: boolean): ImportSummary {
    if (replace) {
      this.catalog.set(imported);
    } else {
      this.catalog.update((c) => ({
        categories: imported.categories.reduce(upsert, c.categories),
        questions: imported.questions.reduce(upsert, c.questions),
      }));
    }
    return { categories: imported.categories.length, questions: imported.questions.length };
  }

  isDefault(question: Question): boolean {
    return question.id.startsWith(DEFAULT_PREFIX);
  }

  private withoutExisting(catalog: Catalog): Catalog {
    const categoryIds = new Set(this.categories().map((c) => c.id));
    const questionIds = new Set(this.questions().map((q) => q.id));
    return {
      categories: catalog.categories.filter((c) => !categoryIds.has(c.id)),
      questions: catalog.questions.filter((q) => !questionIds.has(q.id)),
    };
  }

  private add(addition: Catalog): void {
    this.catalog.update((c) => ({
      categories: [...c.categories, ...addition.categories],
      questions: [...c.questions, ...addition.questions],
    }));
  }
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  const index = items.findIndex((i) => i.id === item.id);
  return index < 0 ? [...items, item] : items.map((i, n) => (n === index ? item : i));
}

function move<T extends { id: string }>(items: T[], id: string, direction: -1 | 1): T[] {
  const from = items.findIndex((i) => i.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const result = [...items];
  [result[from], result[to]] = [result[to], result[from]];
  return result;
}
