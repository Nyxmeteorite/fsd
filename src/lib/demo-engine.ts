/*
 * SMART DEMO ENGINE (client-side "AI")
 *
 * To keep
 * every feature interactive without a backend, this module simulates the AI
 * layer using classic information-retrieval techniques implemented in
 * TypeScript:
 *
 *   • term-frequency scoring with stop-word filtering  → keyword extraction
 *   • sentence scoring (frequency ÷ length penalty)    → extractive summaries
 *   • definition-pattern mining ("X is Y", "X refers to Y") → flashcards / Q&A
 *   • cloze deletion over key sentences                → practice quiz
 *   • keyword-overlap retrieval                        → chat answering
 *
 * This is the OFFLINE engine. The components call src/lib/ai.ts, which uses
 * the real AI through the Express backend when you are signed in and the
 * server has an ANTHROPIC_API_KEY, and falls back to these functions
 * otherwise (so the app always works, even with no server).
 */

export type SummaryMode = "quick" | "detailed" | "exam";

export interface Flashcard {
  id: number;
  front: string;
  back: string;
  source: string;
}

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExamPrep {
  topics: { term: string; weight: number; context: string }[];
  questions: { question: string; answer: string }[];
  checklist: string[];
}

export interface StudyNotes {
  title: string;
  sections: { heading: string; bullets: string[] }[];
}

/* -------------------------------------------------------------------------- */
/*  Internal helpers                                                          */
/* -------------------------------------------------------------------------- */

const STOPWORDS = new Set(
  `a about above after again against all also am an and any are aren't as at be
  because been before being below between both but by can cannot could couldn't
  did didn't do does doesn't doing don't down during each few for from further
  had hadn't has hasn't have haven't having he her here hers herself him
  himself his how however i i'm if in into is isn't it its itself just let's
  may me might more most must mustn't my myself no nor not of off on once only
  or other ought our ours ourselves out over own same shan't she should
  shouldn't so some such than that the their theirs them themselves then there
  these they this those through to too under until up very was wasn't we were
  weren't what when where which while who whom why with won't would wouldn't
  you your yours yourself yourselves will shall one two three use used using
  make makes made get gets example examples thing things good every within
  without first second third etc`
    .split(/\s+/)
    .filter(Boolean)
);

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((p) => clean(p))
    .filter((p) => p.length > 0);
}

function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const para of splitParagraphs(text)) {
    const parts = para.split(/(?<=[.!?])\s+(?=[A-Z"'(])/);
    for (const s of parts) {
      const c = clean(s);
      if (c.length < 25 || !/[a-z]/i.test(c)) continue;
      // Drop heading-like fragments (short lines without terminal punctuation)
      const words = c.split(" ").length;
      if (!/[.!?]$/.test(c) && words < 9) continue;
      out.push(c);
    }
  }
  return out;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

interface TextAnalysis {
  sentences: string[];
  freq: Map<string, number>;
  keywords: string[];
}

function analyze(text: string): TextAnalysis {
  const sentences = splitSentences(text);
  const freq = new Map<string, number>();
  for (const w of tokenize(text)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 14)
    .map(([w]) => w);
  return { sentences, freq, keywords };
}

function scoreSentences(analysis: TextAnalysis): { sentence: string; score: number; index: number }[] {
  return analysis.sentences.map((sentence, index) => {
    const words = tokenize(sentence);
    if (words.length === 0) return { sentence, score: 0, index };
    let sum = 0;
    for (const w of words) sum += analysis.freq.get(w) ?? 0;
    return { sentence, score: sum / Math.sqrt(words.length), index };
  });
}

/** Mine "X is Y" style definitions. */
function mineDefinitions(analysis: TextAnalysis): { term: string; definition: string; sentence: string }[] {
  const found: { term: string; definition: string; sentence: string }[] = [];
  const seen = new Set<string>();
  const pattern =
    /^(?:the\s+|a\s+|an\s+)?([A-Z][A-Za-z0-9.\-]*(?:\s+[A-Za-z0-9.\-]+){0,3}?)\s+(is|are|refers to|means|is defined as|is called|stands for)\s+(.{15,})$/;
  for (const sentence of analysis.sentences) {
    const m = sentence.match(pattern);
    if (!m) continue;
    const term = clean(m[1]).replace(/^[Tt]he\s+/, "");
    if (term.split(" ").length > 4 || term.length < 3) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    found.push({ term, definition: clean(m[3]).replace(/\.$/, ""), sentence });
    if (found.length >= 12) break;
  }
  return found;
}

function bestSentenceFor(term: string, analysis: TextAnalysis): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const s of analysis.sentences) {
    if (s.toLowerCase().includes(term.toLowerCase())) {
      const words = tokenize(s);
      const sc = words.reduce((acc, w) => acc + (analysis.freq.get(w) ?? 0), 0) / Math.sqrt(words.length || 1);
      if (sc > bestScore) {
        bestScore = sc;
        best = s;
      }
    }
  }
  return best;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const jitter = (base: number) => base + Math.floor(Math.random() * 450);

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* -------------------------------------------------------------------------- */
/*  Public API: each fn mimics one future REST endpoint                       */
/* -------------------------------------------------------------------------- */

/** POST /api/generate-summary */
export async function generateSummary(text: string, mode: SummaryMode): Promise<string> {
  await delay(jitter(650));
  const analysis = analyze(text);
  const scored = scoreSentences(analysis).sort((a, b) => b.score - a.score);

  if (scored.length === 0) return "The uploaded document does not contain enough text to summarise yet.";

  const takeOrdered = (n: number) =>
    scored.slice(0, n).sort((a, b) => a.index - b.index).map((s) => s.sentence);

  if (mode === "quick") {
    const points = takeOrdered(6).map((s) => `• ${s}`);
    return `## Quick Overview (5-minute read)\n\nHere are the core ideas extracted from your material:\n\n${points.join("\n")}\n\n**In one sentence:** ${scored[0].sentence}`;
  }

  if (mode === "detailed") {
    const body = takeOrdered(11)
      .map((s, i) => (i % 4 === 0 ? `### Part ${Math.floor(i / 4) + 1}\n\n- ${s}` : `- ${s}`))
      .join("\n");
    const kw = analysis.keywords.slice(0, 6).map((k) => `\`${k}\``).join(", ");
    return `## Deep-Dive Summary (10-minute read)\n\n${body}\n\n### Key terms to remember\n\nThis document repeatedly emphasises: ${kw}. Make sure you can define each of these terms before the exam.`;
  }

  // exam cheat sheet
  const defs = mineDefinitions(analysis).slice(0, 8);
  const rapid = defs
    .slice(0, 5)
    .map((d) => `• **${d.term}**: ${d.definition}`)
    .join("\n");
  const facts = takeOrdered(4)
    .map((s) => `• ${s}`)
    .join("\n");
  return `## Exam Cheat Sheet\n\n### Rapid-fire definitions\n\n${rapid}\n\n### Must-know facts\n\n${facts}\n\n**Last-minute tip:** if you only have 10 minutes, revise the rapid-fire definitions above, since they cover the highest-frequency concepts in this material.`;
}

/** POST /api/generate-flashcards */
export async function generateFlashcards(text: string): Promise<Flashcard[]> {
  await delay(jitter(800));
  const analysis = analyze(text);
  const cards: Flashcard[] = [];

  // 1) Definition-based cards
  const defs = mineDefinitions(analysis);
  for (const d of defs.slice(0, 6)) {
    cards.push({
      id: cards.length + 1,
      front: `What is ${d.term}?`,
      back: capitalize(d.definition) + ".",
      source: d.sentence,
    });
  }

  // 2) Cloze cards from top-scoring sentences (fill until 8 cards)
  const scored = scoreSentences(analysis).sort((a, b) => b.score - a.score);
  for (const s of scored) {
    if (cards.length >= 8) break;
    const words = tokenize(s.sentence);
    const target = words.find((w) => (analysis.freq.get(w) ?? 0) >= 2 && w.length > 4);
    if (!target) continue;
    const re = new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\w*\\b`, "i");
    const blanked = s.sentence.replace(re, "______");
    if (blanked === s.sentence) continue;
    if (cards.some((c) => c.front === `Fill the blank: ${blanked}`)) continue;
    cards.push({
      id: cards.length + 1,
      front: `Fill the blank: ${blanked}`,
      back: target,
      source: s.sentence,
    });
  }

  return cards.slice(0, 8);
}

/** POST /api/generate-quiz */
export async function generateQuiz(text: string): Promise<QuizQuestion[]> {
  await delay(jitter(900));
  const analysis = analyze(text);
  const defs = mineDefinitions(analysis);
  const questions: QuizQuestion[] = [];
  const keywords = analysis.keywords.filter((k) => k.length > 4);

  const shuffled = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);
  const shorten = (s: string, n = 110) => (s.length > n ? s.slice(0, n).replace(/\s\S*$/, "") + "…" : s);

  // Type A: definition questions
  for (const d of shuffled(defs).slice(0, 3)) {
    if (questions.length >= 5) break;
    const others = defs.filter((x) => x.term !== d.term);
    const distractors = shuffled(others).slice(0, 3).map((x) => shorten(capitalize(x.definition)));
    if (distractors.length < 3) continue;
    const options = shuffled([shorten(capitalize(d.definition)), ...distractors]);
    questions.push({
      id: questions.length + 1,
      question: `What is ${d.term}?`,
      options,
      correctIndex: options.indexOf(shorten(capitalize(d.definition))),
      explanation: `From your document: "${d.sentence}"`,
    });
  }

  // Type B: cloze questions
  const scored = scoreSentences(analysis).sort((a, b) => b.score - a.score);
  for (const s of scored) {
    if (questions.length >= 5) break;
    const words = tokenize(s.sentence);
    const target = words.find((w) => (analysis.freq.get(w) ?? 0) >= 2 && w.length > 4);
    if (!target) continue;
    const re = new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\w*\\b`, "i");
    if (!re.test(s.sentence)) continue;
    const blanked = s.sentence.replace(re, "______");
    const pool = keywords.filter((k) => k !== target);
    const distractors = shuffled(pool).slice(0, 3);
    if (distractors.length < 3) continue;
    const options = shuffled([target, ...distractors]).map((w) => capitalize(w));
    if (new Set(options).size < 4) continue;
    questions.push({
      id: questions.length + 1,
      question: `Complete the statement: ${shorten(blanked, 160)}`,
      options,
      correctIndex: options.indexOf(capitalize(target)),
      explanation: `From your document: "${s.sentence}"`,
    });
  }

  // Type C: concept-identification fallback
  const best = scored.slice(0, 6).sort(() => Math.random() - 0.5);
  while (questions.length < 5 && best.length >= 4) {
    const pick = best.pop()!;
    const wrong = best.slice(0, 3).map((b) => shorten(b.sentence));
    if (wrong.length < 3) break;
    const options = shuffled([shorten(pick.sentence), ...wrong]);
    questions.push({
      id: questions.length + 1,
      question: "Which of the following statements appears in your document?",
      options,
      correctIndex: options.indexOf(shorten(pick.sentence)),
      explanation: `This sentence is part of the material you uploaded.`,
    });
  }

  return questions.slice(0, 5);
}

/** POST /api/chat: grounded Q&A */
export async function answerFromDocument(docText: string, question: string): Promise<string> {
  await delay(jitter(700));
  const q = clean(question.toLowerCase());

  if (/^(hi|hello|hey|hii)\b/.test(q)) {
    return "Hello! I'm your study assistant. Ask me anything about the material you uploaded, and I'll answer strictly from that document.";
  }

  if (q.includes("summar") || q.includes("overview") || q.includes("tl;dr")) {
    return generateSummary(docText, "quick");
  }

  if (q.includes("key concept") || q.includes("important topic") || q.includes("keywords")) {
    const analysis = analyze(docText);
    const kw = analysis.keywords.slice(0, 8).map((k) => `• ${capitalize(k)}`).join("\n");
    return `The most frequently discussed concepts in this material are:\n\n${kw}\n\nAsk me to explain any of them!`;
  }

  const analysis = analyze(docText);
  const qTokens = tokenize(question);

  // Direct definition lookup first
  const defs = mineDefinitions(analysis);
  const direct = defs.find((d) => qTokens.some((t) => t === d.term.toLowerCase().replace(/[^a-z0-9]/g, "")));
  if (direct) {
    return `**${direct.term}**: ${direct.definition}.\n\n_Found in your document:_ "${direct.sentence}"`;
  }

  // Keyword-overlap retrieval
  const scored: { s: string; sc: number }[] = [];
  for (const s of analysis.sentences) {
    const sTokens = new Set(tokenize(s));
    let sc = 0;
    for (const t of qTokens) if (sTokens.has(t)) sc += 1;
    if (sc > 0) scored.push({ s, sc });
  }
  scored.sort((a, b) => b.sc - a.sc);

  if (scored.length === 0) {
    return `I couldn't find that specific point in the uploaded material. Try asking about one of the main topics instead, for example: ${analysis.keywords
      .slice(0, 4)
      .map((k) => `"${capitalize(k)}"`)
      .join(", ")}.`;
  }

  const top = scored.slice(0, 2).map((x) => x.s);
  const lead =
    scored[0].sc >= 3
      ? "Here's what your document says about that:"
      : "The closest information I found in your material:";
  return `${lead}\n\n${top.map((s) => `• ${s}`).join("\n")}\n\n_Answers are grounded in the document you uploaded._`;
}

/** POST /api/generate-examprep */
export async function generateExamPrep(text: string): Promise<ExamPrep> {
  await delay(jitter(950));
  const analysis = analyze(text);
  const defs = mineDefinitions(analysis);
  const scored = scoreSentences(analysis).sort((a, b) => b.score - a.score);

  const maxFreq = Math.max(1, ...analysis.keywords.map((k) => analysis.freq.get(k) ?? 0));
  const topics = analysis.keywords.slice(0, 6).map((term) => ({
    term: capitalize(term),
    weight: Math.round(((analysis.freq.get(term) ?? 1) / maxFreq) * 100),
    context: bestSentenceFor(term, analysis) ?? "Discussed in your uploaded material.",
  }));

  const questions = defs.slice(0, 5).map((d) => ({
    question: `Explain: What is ${d.term} and why is it important?`,
    answer: `${capitalize(d.definition)} (drawn from your document).`,
  }));
  if (questions.length < 3) {
    for (const s of scored.slice(0, 3)) {
      questions.push({
        question: `Discuss: ${s.sentence.split(" ").slice(0, 9).join(" ")}…`,
        answer: s.sentence,
      });
    }
  }

  const checklist = analysis.keywords.slice(0, 6).map(
    (k, i) =>
      [
        `Re-read the section that discusses ${k} and note one real-world example`,
        `Answer a practice question about ${k} without looking at notes`,
        `Create one flashcard for ${k} and test yourself tomorrow`,
      ][i % 3]
  );

  return { topics, questions: questions.slice(0, 5), checklist: [...new Set(checklist)].slice(0, 6) };
}

/** POST /api/generate-notes: structure raw text into a study guide */
export async function formatStudyNotes(raw: string, sourceTitle?: string): Promise<StudyNotes> {
  await delay(jitter(800));
  const analysis = analyze(raw);
  const kwSet = new Set(analysis.keywords);

  const paragraphs = splitParagraphs(raw).filter((p) => p.length > 20);
  const sections: StudyNotes["sections"] = [];

  const chunk = 4;
  for (let i = 0; i < paragraphs.length; i += chunk) {
    const group = paragraphs.slice(i, i + chunk);
    if (group.length === 0) continue;

    const bullets: string[] = [];
    for (const para of group) {
      const sentences = para.split(/(?<=[.!?])\s+(?=[A-Z"'(])/).map(clean).filter((s) => s.length > 20);
      for (const s of sentences) bullets.push(s);
    }

    // Heading = most frequent keyword inside this group
    const localFreq = new Map<string, number>();
    for (const w of tokenize(group.join(" "))) localFreq.set(w, (localFreq.get(w) ?? 0) + 1);
    const headingTerm =
      [...localFreq.entries()].sort((a, b) => b[1] - a[1]).find(([w]) => w.length > 3)?.[0] ??
      `Part ${sections.length + 1}`;

    sections.push({
      heading: capitalize(headingTerm),
      bullets: bullets.slice(0, 6),
    });
  }

  // Bold key terms in bullets
  for (const s of sections) {
    s.bullets = s.bullets.map((b) => {
      const words = b.split(" ");
      return words
        .map((w) => {
          const bare = w.toLowerCase().replace(/[^a-z0-9\-']/g, "");
          return kwSet.has(bare) && bare.length > 4 ? `**${w}**` : w;
        })
        .join(" ");
    });
  }

  return {
    title: sourceTitle ? `Study Guide: ${sourceTitle}` : "Structured Study Guide",
    sections: sections.slice(0, 6),
  };
}
