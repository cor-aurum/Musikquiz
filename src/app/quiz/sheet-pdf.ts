import type { jsPDF } from 'jspdf';
import {
  acceptedAnswers,
  ACTION_SCORINGS,
  groupNumbers,
  LETTERS,
  Question,
  Quiz,
  quizCategories,
  withUnit,
} from './model';
import { correctPosition, maxPoints, optionOrder } from './scoring';

type Rgb = [number, number, number];

/** Teil einer Frage, dessen Höhe vorab feststeht, damit er nicht über einen Seitenumbruch fällt */
interface Block {
  height: number;
  draw: (top: number) => void;
}

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 15;
const WIDTH = PAGE_W - 2 * MARGIN;
const FOOTER = 10;
const BOTTOM = PAGE_H - MARGIN - FOOTER;
/** Platz links für die Fragennummer */
const NUMBER_W = 9;
/** Platz rechts für die Punkte */
const POINTS_W = 14;
const TEXT_W = WIDTH - NUMBER_W - POINTS_W;
const LINE = 5;

const NAVY: Rgb = [27, 38, 64];
const BRASS: Rgb = [196, 146, 30];
const INK: Rgb = [30, 30, 36];
const MUTED: Rgb = [110, 110, 125];
const RULE: Rgb = [190, 190, 200];
const GREEN: Rgb = [24, 120, 64];

/** Antwortbögen aller (oder der angegebenen) Gruppen in einer Datei herunterladen. */
export async function downloadAnswerSheets(quiz: Quiz, groups = groupNumbers(quiz)): Promise<void> {
  const doc = await createDoc();
  buildAnswerSheets(doc, quiz, groups);
  const suffix = groups.length === 1 ? `gruppe-${groups[0]}` : 'antwortboegen';
  doc.save(`${slug(quiz.title)}-${suffix}.pdf`);
}

export async function downloadSolutions(quiz: Quiz): Promise<void> {
  const doc = await createDoc();
  buildSolutions(doc, quiz);
  doc.save(`${slug(quiz.title)}-loesungen.pdf`);
}

/** Lädt jsPDF erst, wenn wirklich ein PDF gebraucht wird. */
async function createDoc(): Promise<jsPDF> {
  const { jsPDF } = await import('jspdf');
  return new jsPDF({ unit: 'mm', format: 'a4' });
}

export function buildAnswerSheets(doc: jsPDF, quiz: Quiz, groups: readonly number[]): jsPDF {
  const w = new Writer(doc);
  groups.forEach((group, i) => {
    if (i > 0) w.newPage();
    const firstPage = w.pageNumber();
    answerSheet(w, quiz, group);
    w.footers(firstPage, `${quiz.title} · Gruppe ${group}`);
  });
  return doc;
}

export function buildSolutions(doc: jsPDF, quiz: Quiz): jsPDF {
  const w = new Writer(doc);
  w.header(`Lösungen: ${quiz.title}`, subtitle(quiz), 'LÖSUNGEN');
  w.materialList(quiz);
  let category = '';
  quiz.questions.forEach((question, i) => {
    if (quiz.showCategories) category = w.categoryHeading(quiz, question, category);
    w.solution(quiz, question, i + 1);
  });
  if (quiz.shuffleOptions && quiz.questions.some((q) => q.type === 'choice')) {
    w.letterTable(quiz);
  }
  w.footers(1, `${quiz.title} · Lösungen`);
  return doc;
}

function answerSheet(w: Writer, quiz: Quiz, group: number): void {
  w.header(quiz.title, subtitle(quiz), String(group));
  w.nameLine();
  if (quiz.jokerEnabled) w.jokerBox(quizCategories(quiz));
  w.hint(sheetHint(quiz));
  let category = '';
  quiz.questions.forEach((question, i) => {
    if (quiz.showCategories) category = w.categoryHeading(quiz, question, category);
    w.question(quiz, group, question, i + 1);
  });
  w.scoreBox(quiz.jokerEnabled ? undefined : maxPoints(quiz.questions));
}

/** Kurze Anleitung oben auf dem Bogen, nur für die Fragetypen, die vorkommen */
function sheetHint(quiz: Quiz): string {
  const types = new Set(quiz.questions.map((q) => q.type));
  const parts = [
    types.has('choice') ? 'Multiple Choice: genau ein Kästchen ankreuzen.' : '',
    types.has('text') ? 'Freitext: Antwort auf die Linie schreiben.' : '',
    types.has('estimate')
      ? 'Schätzfragen: eine Zahl eintragen – wer am nächsten liegt, gewinnt.'
      : '',
    types.has('action')
      ? 'Aktionsaufgaben löst ihr vor allen; die Jury trägt das Ergebnis ein.'
      : '',
    'Bitte deutlich schreiben – unleserliche Antworten zählen nicht.',
  ];
  return parts.filter(Boolean).join(' ');
}

function subtitle(quiz: Quiz): string {
  const date = quiz.date ? new Date(quiz.date + 'T12:00').toLocaleDateString('de-DE') : '';
  return [quiz.subtitle.trim(), date].filter(Boolean).join(' · ');
}

function formatPoints(points: number): string {
  return `${points.toLocaleString('de-DE')} P.`;
}

/** Schreibt fortlaufend von oben nach unten und beginnt bei Bedarf eine neue Seite. */
class Writer {
  y = MARGIN;

  constructor(private readonly doc: jsPDF) {}

  pageNumber(): number {
    return this.doc.getNumberOfPages();
  }

  newPage(): void {
    this.doc.addPage();
    this.y = MARGIN;
  }

  /** Neue Seite, falls `height` nicht mehr passt */
  ensure(height: number): void {
    if (this.y + height > BOTTOM) this.newPage();
  }

  font(size: number, style: 'normal' | 'bold' | 'italic' = 'normal', color: Rgb = INK): void {
    this.doc.setFont('helvetica', style);
    this.doc.setFontSize(size);
    this.doc.setTextColor(...color);
  }

  lines(text: string, width: number): string[] {
    return this.doc.splitTextToSize(pdfText(text), width) as string[];
  }

  /** Kopf mit Titel und rechts einem Kasten, z. B. der Gruppennummer */
  header(title: string, sub: string, badge: string): void {
    const doc = this.doc;
    const badgeW = badge.length > 4 ? 46 : 30;
    doc.setFillColor(...NAVY);
    doc.roundedRect(MARGIN, this.y, WIDTH, 24, 3, 3, 'F');
    this.font(18, 'bold', [255, 255, 255]);
    doc.text(this.lines(title, WIDTH - badgeW - 12)[0] ?? '', MARGIN + 6, this.y + 10);
    this.font(10, 'normal', [220, 222, 235]);
    doc.text(this.lines(sub, WIDTH - badgeW - 12)[0] ?? '', MARGIN + 6, this.y + 17);

    const x = MARGIN + WIDTH - badgeW - 3;
    doc.setFillColor(...BRASS);
    doc.roundedRect(x, this.y + 3, badgeW, 18, 2, 2, 'F');
    if (badge.length > 4) {
      this.font(9, 'bold', NAVY);
      doc.text(pdfText(badge), x + badgeW / 2, this.y + 13.5, { align: 'center' });
    } else {
      this.font(7, 'bold', NAVY);
      doc.text('GRUPPE', x + badgeW / 2, this.y + 8, { align: 'center' });
      this.font(16, 'bold', NAVY);
      doc.text(badge, x + badgeW / 2, this.y + 17.5, { align: 'center' });
    }
    this.y += 32;
  }

  nameLine(): void {
    this.font(11, 'bold');
    this.doc.text('Gruppenname:', MARGIN, this.y);
    this.doc.setDrawColor(...INK);
    this.doc.setLineWidth(0.3);
    this.doc.line(MARGIN + 30, this.y + 1, MARGIN + WIDTH, this.y + 1);
    this.y += 9;
  }

  hint(text: string): void {
    this.font(8.5, 'italic', MUTED);
    const lines = this.lines(text, WIDTH);
    this.doc.text(lines, MARGIN, this.y);
    this.y += lines.length * 4 + 3;
  }

  /** Überschrift, wenn die Kategorie wechselt; gibt die aktuelle Kategorie zurück. */
  categoryHeading(quiz: Quiz, question: Question, previous: string): string {
    if (question.categoryId === previous) return previous;
    this.ensure(22);
    this.y += 2;
    this.font(11, 'bold', BRASS);
    this.doc.text(pdfText(quiz.categoryNames[question.categoryId] ?? ''), MARGIN, this.y);
    this.doc.setDrawColor(...BRASS);
    this.doc.setLineWidth(0.4);
    this.doc.line(MARGIN, this.y + 1.5, MARGIN + WIDTH, this.y + 1.5);
    this.y += 7;
    return question.categoryId;
  }

  /** Kasten zum Ankreuzen der Joker-Kategorie */
  jokerBox(categories: { id: string; name: string }[]): void {
    this.font(9.5, 'normal');
    const items = categories.map((c) => ({ name: pdfText(c.name), width: 0 }));
    items.forEach((item) => (item.width = this.doc.getTextWidth(item.name) + 9));
    const rows: (typeof items)[] = [[]];
    let x = 0;
    for (const item of items) {
      if (x + item.width > WIDTH - 8 && rows[rows.length - 1].length > 0) {
        rows.push([]);
        x = 0;
      }
      rows[rows.length - 1].push(item);
      x += item.width;
    }
    const height = 11 + rows.length * 6;
    this.doc.setFillColor(253, 246, 228);
    this.doc.setDrawColor(...BRASS);
    this.doc.setLineWidth(0.4);
    this.doc.roundedRect(MARGIN, this.y - 4, WIDTH, height, 2, 2, 'FD');
    this.font(9.5, 'bold', NAVY);
    this.doc.text('JOKER:', MARGIN + 4, this.y + 1);
    this.font(8.5, 'italic', MUTED);
    this.doc.text(
      'Kreuzt genau eine Kategorie an – ihre Punkte zählen für euch doppelt.',
      MARGIN + 20,
      this.y + 1,
    );
    rows.forEach((row, r) => {
      let left = MARGIN + 4;
      const top = this.y + 4 + r * 6;
      for (const item of row) {
        this.doc.setDrawColor(...INK);
        this.doc.setLineWidth(0.35);
        this.doc.rect(left, top, 3.6, 3.6);
        this.font(9.5, 'normal');
        this.doc.text(item.name, left + 5.5, top + 3);
        left += item.width;
      }
    });
    this.y += height + 3;
  }

  question(quiz: Quiz, group: number, question: Question, number: number): void {
    const text =
      question.id === quiz.tiebreakerId && question.type === 'estimate'
        ? `${question.text} (Stichfrage bei Punktgleichheit)`
        : question.text;
    const textLines = this.questionLines(text);
    const body = this.answerBlock(quiz, group, question);
    this.ensure(textLines.length * LINE + body.height + 6);

    this.questionText(number, textLines, question.points);
    body.draw(this.y);
    this.y += body.height + 6;
  }

  /** Fragetext umbrochen in der Schrift, in der er gedruckt wird */
  private questionLines(text: string): string[] {
    this.font(10.5, 'normal');
    return this.lines(text, TEXT_W);
  }

  private questionText(number: number, textLines: string[], points: number): void {
    this.font(10.5, 'bold');
    this.doc.text(`${number}.`, MARGIN, this.y);
    this.font(10.5, 'normal');
    this.doc.text(textLines, MARGIN + NUMBER_W, this.y);
    this.font(8.5, 'normal', MUTED);
    this.doc.text(formatPoints(points), MARGIN + WIDTH, this.y, { align: 'right' });
    this.y += textLines.length * LINE;
  }

  private answerBlock(quiz: Quiz, group: number, question: Question): Block {
    switch (question.type) {
      case 'choice':
        return this.optionLayout(question.options, optionOrder(quiz, group, question));
      case 'text':
        return this.writingLines(question.lines);
      case 'estimate':
        return this.fieldLine('Unsere Schätzung:', question.unit, false);
      case 'action':
        return question.scoring === 'jury'
          ? this.fieldLine('Jury:', `von ${formatPoints(question.points)}`, true)
          : this.fieldLine('Ergebnis (Jury):', question.unit, true);
    }
  }

  /** Eine Zeile mit Beschriftung, Schreiblinie und Einheit; für die Jury hinterlegt */
  private fieldLine(label: string, unit: string, jury: boolean): Block {
    const draw = (top: number) => {
      const x = MARGIN + NUMBER_W;
      const y = top + 6;
      if (jury) {
        this.doc.setFillColor(242, 242, 246);
        this.doc.roundedRect(x - 2, top + 0.5, 100, 8.5, 1.5, 1.5, 'F');
      }
      this.font(9.5, 'bold', jury ? MUTED : INK);
      this.doc.text(label, x, y);
      const start = x + this.doc.getTextWidth(label) + 3;
      this.doc.setDrawColor(...(jury ? RULE : INK));
      this.doc.setLineWidth(0.3);
      this.doc.line(start, y + 0.8, start + 35, y + 0.8);
      this.font(9.5, 'normal', MUTED);
      if (unit) this.doc.text(pdfText(unit), start + 37, y);
    };
    return { height: 11, draw };
  }

  /** Schreiblinien für eine Freitextantwort */
  private writingLines(count: number): Block {
    const draw = (top: number) => {
      this.doc.setDrawColor(...RULE);
      this.doc.setLineWidth(0.3);
      for (let i = 1; i <= count; i++) {
        const y = top + i * 9 - 1;
        this.doc.line(MARGIN + NUMBER_W, y, MARGIN + WIDTH - POINTS_W, y);
      }
    };
    return { height: count * 9 + 2, draw };
  }

  /** Antworten mit Kästchen; kurze Antworten zweispaltig */
  private optionLayout(options: string[], order: number[]): Block {
    this.font(10, 'normal');
    const columnW = (TEXT_W - 4) / 2;
    const twoColumns = order.every(
      (index) => this.lines(options[index], columnW - 10).length === 1,
    );
    const width = twoColumns ? columnW : TEXT_W;
    const rows = order.map((index) => this.lines(options[index], width - 10));
    const rowHeight = (lines: string[]) => Math.max(lines.length * 4.6, 5) + 1.8;
    const columnHeights = twoColumns
      ? [0, 1].map((col) =>
          rows.filter((_, i) => i % 2 === col).reduce((h, r) => h + rowHeight(r), 0),
        )
      : [rows.reduce((h, r) => h + rowHeight(r), 0)];
    const height = Math.max(...columnHeights) + 1.5;

    const draw = (top: number) => {
      const y = [top + 1.5, top + 1.5];
      rows.forEach((lines, i) => {
        const col = twoColumns ? i % 2 : 0;
        const x = MARGIN + NUMBER_W + col * (columnW + 4);
        this.doc.setDrawColor(...INK);
        this.doc.setLineWidth(0.35);
        this.doc.rect(x, y[col] - 0.3, 4, 4);
        this.font(10, 'bold');
        this.doc.text(LETTERS[i], x + 6, y[col] + 3.1);
        this.font(10, 'normal');
        this.doc.text(lines, x + 11, y[col] + 3.1);
        y[col] += rowHeight(lines);
      });
    };
    return { height, draw };
  }

  scoreBox(max: number | undefined): void {
    this.ensure(18);
    this.y += 4;
    const boxW = 70;
    const x = MARGIN + WIDTH - boxW;
    this.doc.setDrawColor(...NAVY);
    this.doc.setLineWidth(0.5);
    this.doc.roundedRect(x, this.y, boxW, 12, 2, 2);
    this.font(9, 'bold', NAVY);
    this.doc.text('Punkte (Spielleitung):', x + 3, this.y + 7.5);
    this.font(10, 'normal', NAVY);
    const total = max === undefined ? '______' : `____ / ${max.toLocaleString('de-DE')}`;
    this.doc.text(total, x + boxW - 3, this.y + 7.5, { align: 'right' });
    this.y += 16;
  }

  /** Material aller Aktionsaufgaben als Packliste */
  materialList(quiz: Quiz): void {
    const items = quiz.questions
      .map((q, i) => ({ q, number: i + 1 }))
      .filter(({ q }) => q.type === 'action' && q.materials);
    if (items.length === 0) return;
    this.font(11, 'bold', NAVY);
    this.doc.text('Material für die Aktionsaufgaben', MARGIN, this.y);
    this.y += 6;
    for (const { q, number } of items) {
      if (q.type !== 'action') continue;
      this.font(9.5, 'normal');
      const lines = this.lines(`${q.materials} (Aufgabe ${number})`, WIDTH - 8);
      this.ensure(lines.length * 4.6);
      this.doc.setDrawColor(...INK);
      this.doc.rect(MARGIN, this.y - 3, 3.2, 3.2);
      this.doc.text(lines, MARGIN + 6, this.y);
      this.y += lines.length * 4.6 + 1;
    }
    this.y += 5;
  }

  solution(quiz: Quiz, question: Question, number: number): void {
    const textLines = this.questionLines(question.text);
    const answer = this.lines(solutionText(quiz, question), TEXT_W - 16);
    const alternatives = solutionDetails(quiz, question).flatMap((d) => this.lines(d, TEXT_W));
    const explanation = question.explanation ? this.lines(question.explanation, TEXT_W) : [];
    const height =
      (textLines.length + answer.length) * LINE +
      (alternatives.length + explanation.length) * 4.2 +
      5;
    this.ensure(height);

    this.questionText(number, textLines, question.points);
    const x = MARGIN + NUMBER_W;
    this.font(9.5, 'bold', GREEN);
    this.doc.text(question.type === 'action' ? 'Wertung:' : 'Lösung:', x, this.y);
    this.doc.text(answer, x + 16, this.y);
    this.y += answer.length * LINE;
    if (alternatives.length) {
      this.font(9, 'normal', MUTED);
      this.doc.text(alternatives, x, this.y);
      this.y += alternatives.length * 4.2;
    }
    if (explanation.length) {
      this.font(9, 'italic', MUTED);
      this.doc.text(explanation, x, this.y);
      this.y += explanation.length * 4.2;
    }
    this.y += 4;
  }

  /** Tabelle der richtigen Buchstaben je Gruppe, wenn die Antworten gemischt sind */
  letterTable(quiz: Quiz): void {
    const choice = quiz.questions
      .map((question, i) => ({ question, number: i + 1 }))
      .filter(({ question }) => question.type === 'choice');
    const perRow = 24;
    const labelW = 18;
    const cellW = (WIDTH - labelW) / perRow;
    this.newPage();
    this.font(12, 'bold', NAVY);
    this.doc.text('Richtige Buchstaben je Gruppe', MARGIN, this.y);
    this.y += 5;
    this.hint('Die Antworten sind auf jedem Bogen anders gemischt. Spalten: Nummer der Frage.');

    for (let start = 0; start < choice.length; start += perRow) {
      const chunk = choice.slice(start, start + perRow);
      this.ensure(12 + 5 * 2);
      this.font(8, 'bold', MUTED);
      chunk.forEach((c, i) =>
        this.doc.text(String(c.number), MARGIN + labelW + i * cellW + cellW / 2, this.y, {
          align: 'center',
        }),
      );
      this.y += 5;
      for (const group of groupNumbers(quiz)) {
        this.ensure(5);
        if (group % 2 === 0) {
          this.doc.setFillColor(242, 242, 246);
          this.doc.rect(MARGIN, this.y - 3.6, WIDTH, 5, 'F');
        }
        this.font(8.5, 'bold');
        this.doc.text(`Gruppe ${group}`, MARGIN, this.y);
        this.font(9, 'normal');
        chunk.forEach((c, i) =>
          this.doc.text(
            LETTERS[correctPosition(quiz, group, c.question)],
            MARGIN + labelW + i * cellW + cellW / 2,
            this.y,
            { align: 'center' },
          ),
        );
        this.y += 5;
      }
      this.y += 6;
    }
  }

  /** Fußzeile „Seite x von y“ auf allen Seiten ab `firstPage` */
  footers(firstPage: number, label: string): void {
    const last = this.doc.getNumberOfPages();
    for (let page = firstPage; page <= last; page++) {
      this.doc.setPage(page);
      this.font(8, 'normal', MUTED);
      this.doc.text(pdfText(label), MARGIN, PAGE_H - MARGIN + 2);
      this.doc.text(
        `Seite ${page - firstPage + 1} von ${last - firstPage + 1}`,
        MARGIN + WIDTH,
        PAGE_H - MARGIN + 2,
        { align: 'right' },
      );
    }
    this.doc.setPage(last);
  }
}

/** Lösung für den Lösungsbogen; Multiple Choice ohne Mischen mit Buchstabe. */
function solutionText(quiz: Quiz, question: Question): string {
  switch (question.type) {
    case 'text':
      return acceptedAnswers(question)[0] ?? '';
    case 'choice': {
      const answer = question.options[question.correct];
      return quiz.shuffleOptions ? answer : `${LETTERS[question.correct]}) ${answer}`;
    }
    case 'estimate':
      return withUnit(question.answer, question.unit);
    case 'action':
      return ACTION_SCORINGS.find((s) => s.value === question.scoring)?.label ?? '';
  }
}

/** Zusätzliche Zeilen unter der Lösung */
function solutionDetails(quiz: Quiz, question: Question): string[] {
  switch (question.type) {
    case 'text':
      return question.alternatives.length
        ? [`Ebenfalls richtig: ${question.alternatives.join('; ')}`]
        : [];
    case 'choice':
      return [];
    case 'estimate':
      return [
        'Punkte nach Platz: am nächsten dran = alle Punkte.',
        question.id === quiz.tiebreakerId ? 'Stichfrage bei Punktgleichheit.' : '',
      ].filter(Boolean);
    case 'action':
      return [
        question.instructions ? `Ablauf: ${question.instructions}` : '',
        question.materials ? `Material: ${question.materials}` : '',
        question.scoring === 'jury'
          ? `Jury vergibt 0 bis ${formatPoints(question.points)}`
          : `Messwert${question.unit ? ` in ${question.unit}` : ''} eintragen; Punkte nach Platz.`,
      ].filter(Boolean);
  }
}

/** Zeichen, die die Standardschrift des PDFs nicht kennt (WinAnsi), ersetzen. */
const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const REPLACEMENTS: Record<string, string> = { '′': "'", '″': '"', '♭': 'b', '♯': '#', '♮': '' };

/**
 * Ersetzt Zeichen, die die Standardschrift nicht kennt: bekannte Sonderzeichen sinngemäß, Buchstaben mit
 * Akzent durch den Grundbuchstaben (ř → r), alles andere durch „?“.
 */
export function pdfText(text: string): string {
  return [...text]
    .map((char) => {
      if (char in REPLACEMENTS) return REPLACEMENTS[char];
      if (printable(char)) return char;
      const base = char.normalize('NFD')[0];
      return base !== char && printable(base) ? base : '?';
    })
    .join('');
}

function printable(char: string): boolean {
  return char.charCodeAt(0) < 256 || WIN_ANSI_EXTRA.includes(char);
}

export function slug(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'musikquiz';
}
