import { jsPDF } from 'jspdf';
import { catalogToJson, parseCatalog } from './catalog-file';
import { defaultCatalog } from './default-catalog';
import { drawQuestions } from './draw';
import { Quiz } from './model';
import { buildAnswerSheets, buildSolutions, pdfText } from './sheet-pdf';

describe('default catalog', () => {
  const catalog = defaultCatalog();

  it('has unique ids and every question belongs to a category', () => {
    const ids = catalog.questions.map((q) => q.id);
    const categoryIds = new Set(catalog.categories.map((c) => c.id));

    expect(new Set(ids).size).toBe(ids.length);
    expect(catalog.questions.every((q) => categoryIds.has(q.categoryId))).toBe(true);
  });

  it('survives export and import unchanged', () => {
    expect(parseCatalog(JSON.parse(catalogToJson(catalog)))).toEqual(catalog);
  });

  it('only uses characters the PDF font can print', () => {
    const texts = catalog.questions.flatMap((q) =>
      q.type === 'choice'
        ? [q.text, ...q.options]
        : q.type === 'text'
          ? [q.text, q.answer, ...q.alternatives]
          : q.type === 'estimate'
            ? [q.text, q.unit, q.explanation]
            : [q.text, q.instructions, q.materials, q.unit],
    );

    expect(texts.filter((t) => pdfText(t).includes('?') && !t.includes('?'))).toEqual([]);
  });

  it('prints accented letters outside the PDF font as their base letter', () => {
    expect(pdfText('Antonín Dvořák, Leoš Janáček')).toBe('Antonín Dvorák, Leoš Janácek');
  });
});

describe('parseCatalog', () => {
  it('rejects data that is not a catalog', () => {
    expect(() => parseCatalog({ foo: 1 })).toThrowError(/keinen Fragenkatalog/);
  });

  it('drops a choice question whose correct answer does not exist', () => {
    const result = parseCatalog({
      categories: [{ id: 'c', name: 'C' }],
      questions: [{ id: 'q', text: 'T', type: 'choice', options: ['a', 'b'], correct: 5 }],
    });

    expect(result.questions).toEqual([]);
  });

  it('drops an estimate without a numeric answer and reads unknown action scoring as jury', () => {
    const result = parseCatalog({
      categories: [{ id: 'c', name: 'C' }],
      questions: [
        { id: 'e1', text: 'T', type: 'estimate', answer: null },
        { id: 'e2', text: 'T', type: 'estimate', answer: 12.5, unit: 'm' },
        { id: 'a', text: 'T', type: 'action', scoring: 'fastest', points: 0 },
      ],
    });

    expect(result.questions.map((q) => q.id)).toEqual(['e2', 'a']);
    expect(result.questions[1]).toEqual(expect.objectContaining({ scoring: 'jury', points: 0 }));
  });
});

describe('drawQuestions', () => {
  it('draws the requested number per category and prefers unused questions', () => {
    const { categories, questions } = defaultCatalog();
    const first = categories[0];
    const inFirst = questions.filter((q) => q.categoryId === first.id);
    const avoid = new Set(inFirst.slice(0, inFirst.length - 2).map((q) => q.id));

    const drawn = drawQuestions(categories, questions, {
      counts: { [first.id]: 2 },
      difficulties: [1, 2, 3],
      avoid,
    });

    expect(drawn.length).toBe(2);
    expect(drawn.every((q) => !avoid.has(q.id))).toBe(true);
  });
});

describe('PDF', () => {
  const { categories, questions } = defaultCatalog();
  const quiz: Quiz = {
    id: 'quiz',
    title: 'Großes Musikquiz',
    subtitle: 'Bläserfreizeit',
    date: '2026-12-08',
    createdAt: '',
    groupCount: 3,
    groupNames: {},
    shuffleOptions: true,
    seed: 7,
    showCategories: true,
    questions,
    categoryNames: Object.fromEntries(categories.map((c) => [c.id, c.name])),
    results: {},
    tiebreakerId: '',
    jokerEnabled: false,
    jokers: {},
  };

  it('starts every group sheet on a new page', () => {
    const single = buildAnswerSheets(new jsPDF({ unit: 'mm', format: 'a4' }), quiz, [1]);
    const all = buildAnswerSheets(new jsPDF({ unit: 'mm', format: 'a4' }), quiz, [1, 2, 3]);

    expect(single.getNumberOfPages()).toBeGreaterThan(1);
    expect(all.getNumberOfPages()).toBe(3 * single.getNumberOfPages());
  });

  it('builds the solutions with the letter table', () => {
    const doc = buildSolutions(new jsPDF({ unit: 'mm', format: 'a4' }), quiz);

    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
  });
});
