import { ActionQuestion, ChoiceQuestion, EstimateQuestion, Quiz, TextQuestion } from './model';
import {
  correctPosition,
  emptyAnswer,
  groupScore,
  optionOrder,
  parseLetters,
  questionPoints,
  ranking,
} from './scoring';

const choice: ChoiceQuestion = {
  id: 'q1',
  categoryId: 'c1',
  type: 'choice',
  text: 'Wie viele Ventile?',
  options: ['2', '3', '4', '5'],
  correct: 1,
  points: 1,
  difficulty: 1,
  explanation: '',
};

const text: TextQuestion = {
  id: 'q2',
  categoryId: 'c2',
  type: 'text',
  text: 'Wer war der Posaunengeneral?',
  answer: 'Johannes Kuhlo',
  alternatives: [],
  lines: 1,
  points: 2,
  difficulty: 1,
  explanation: '',
};

function quiz(overrides: Partial<Quiz> = {}): Quiz {
  return {
    id: 'quiz',
    title: 'Test',
    subtitle: '',
    date: '2026-12-08',
    createdAt: '',
    groupCount: 3,
    groupNames: {},
    shuffleOptions: false,
    seed: 42,
    showCategories: true,
    questions: [choice, text],
    categoryNames: { c1: 'Blech', c2: 'Geschichte' },
    results: {},
    tiebreakerId: '',
    jokerEnabled: false,
    jokers: {},
    ...overrides,
  };
}

describe('optionOrder', () => {
  it('keeps the catalog order without shuffling', () => {
    expect(optionOrder(quiz(), 1, choice)).toEqual([0, 1, 2, 3]);
  });

  it('shuffles per group, but the same way every time', () => {
    const shuffledQuiz = quiz({ shuffleOptions: true, groupCount: 20 });
    const orders = Array.from({ length: 20 }, (_, g) => optionOrder(shuffledQuiz, g + 1, choice));

    expect(orders[4]).toEqual(optionOrder(shuffledQuiz, 5, choice));
    expect([...orders[0]].sort()).toEqual([0, 1, 2, 3]);
    expect(new Set(orders.map((o) => o.join())).size).toBeGreaterThan(1);
  });

  it('finds the letter of the correct answer on each sheet', () => {
    const shuffledQuiz = quiz({ shuffleOptions: true });
    const order = optionOrder(shuffledQuiz, 2, choice);

    expect(order[correctPosition(shuffledQuiz, 2, choice)]).toBe(choice.correct);
  });
});

describe('ranking', () => {
  it('adds full points for the correct choice and partial points for free text', () => {
    const score = groupScore(quiz({ results: { 1: { q1: 1, q2: 0.5 } } }), 1);

    expect(score.points).toBe(2);
    expect(score.max).toBe(3);
    expect(score.evaluated).toBe(2);
    expect(score.correct).toBe(1);
    expect(score.byCategory.map((c) => c.points)).toEqual([1, 1]);
  });

  it('gives no points for a wrong or invalid choice', () => {
    const score = groupScore(quiz({ results: { 1: { q1: 2 }, 2: { q1: -1 } } }), 1);

    expect(score.points).toBe(0);
    expect(groupScore(quiz({ results: { 2: { q1: -1 } } }), 2).points).toBe(0);
  });

  it('sorts by points and lets equal scores share a place', () => {
    const result = ranking(quiz({ results: { 1: { q1: 1 }, 2: { q1: 1, q2: 1 }, 3: { q1: 1 } } }));

    expect(result.map((r) => [r.group, r.rank])).toEqual([
      [2, 1],
      [1, 2],
      [3, 2],
    ]);
  });
});

describe('parseLetters', () => {
  it('reads letters, ignores separators and marks invalid answers', () => {
    expect(parseLetters('a b,-c?z')).toEqual([0, 1, -1, 2, -1, null]);
  });
});

const estimate: EstimateQuestion = {
  id: 'q3',
  categoryId: 'c2',
  type: 'estimate',
  text: 'Wie lang ist eine B-Tuba ausgerollt?',
  answer: 100,
  unit: 'cm',
  points: 2,
  difficulty: 1,
  explanation: '',
};

const fastest: ActionQuestion = {
  id: 'q4',
  categoryId: 'c1',
  type: 'action',
  text: 'Ventile aus- und einbauen',
  instructions: '',
  materials: '',
  scoring: 'lowest',
  unit: 's',
  points: 3,
  difficulty: 1,
  explanation: '',
};

describe('ranked questions', () => {
  it('gives the closest estimate full points and the others points by place', () => {
    const q = quiz({
      questions: [estimate],
      results: { 1: { q3: 95 }, 2: { q3: 110 }, 3: { q3: 100 } },
    });

    expect([1, 2, 3].map((g) => questionPoints(q, estimate, q.results[g]['q3']))).toEqual([
      1.5, 0.5, 2,
    ]);
  });

  it('ranks a timed action by the lowest value and ignores groups without a value', () => {
    const q = quiz({
      questions: [fastest],
      results: { 1: { q4: 80 }, 2: { q4: 45 }, 3: { q4: null } },
    });

    expect(questionPoints(q, fastest, 45)).toBe(3);
    expect(questionPoints(q, fastest, 80)).toBe(1.5);
    expect(questionPoints(q, fastest, null)).toBe(0);
  });

  it('lets groups with the same value share the place', () => {
    const q = quiz({
      questions: [estimate],
      results: { 1: { q3: 90 }, 2: { q3: 110 }, 3: { q3: 50 } },
    });

    expect(questionPoints(q, estimate, 90)).toBe(2);
    expect(questionPoints(q, estimate, 110)).toBe(2);
    expect(questionPoints(q, estimate, 50)).toBe(0.5);
  });

  it('marks an open estimate as "no answer" rather than as a value', () => {
    expect(emptyAnswer(estimate)).toBeNull();
    expect(emptyAnswer(choice)).toBe(-1);
  });
});

describe('joker', () => {
  it('doubles points and maximum of the chosen category', () => {
    const score = groupScore(
      quiz({ jokerEnabled: true, jokers: { 1: 'c1' }, results: { 1: { q1: 1, q2: 0.5 } } }),
      1,
    );

    expect(score.points).toBe(3);
    expect(score.max).toBe(4);
    expect(score.byCategory.map((c) => c.joker)).toEqual([true, false]);
  });
});

describe('tiebreaker', () => {
  it('puts the closer estimate first when points are equal', () => {
    const tiebreaker = { ...estimate, points: 0 };
    const result = ranking(
      quiz({
        questions: [choice, tiebreaker],
        tiebreakerId: tiebreaker.id,
        results: { 1: { q1: 1, q3: 95 }, 2: { q1: 1, q3: 101 }, 3: {} },
      }),
    );

    expect(result.map((r) => [r.group, r.rank, r.tiebreak])).toEqual([
      [2, 1, 1],
      [1, 2, 5],
      [3, 3, undefined],
    ]);
  });
});
