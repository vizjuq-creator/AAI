import arConjugationData from './data/arConjugation.json' with { type: 'json' };
import openArabeePatternData from './data/openArabeeTriliteralPatterns.json' with { type: 'json' };

export type MorphologyCandidate = {
  root: string;
  pattern: string;
  patternCode: string;
  label: string;
  source: string;
  origin: 'dataset' | 'editorial-example' | 'deterministic-rule';
  evidence: string[];
  ruleId?: string;
  tense?: 'past' | 'imperfect';
};

export type LexiconEvidence =
  | 'dataset-marked'
  | 'dataset-unvocalized'
  | 'dataset-bare-fallback'
  | 'no-dataset-match';

export type LexiconLookup = {
  candidates: MorphologyCandidate[];
  totalCandidates: number;
  evidence: LexiconEvidence;
};

export type ArabicParadigm = {
  id: string;
  lemma: string;
  root: string;
  wazn: string;
  form: string;
  vowels?: { past?: string; nonpast?: string } | null;
  source: { printed_page?: number; page?: number; label?: string; model?: number };
  recordType: 'abstract-template' | 'lexical-paradigm';
  conjugation: Record<string, Record<string, string | string[] | null> | null>;
  derived?: {
    masdar?: string | string[] | null;
    active_participle?: string | null;
    passive_participle?: string | null;
  };
};

export type DerivationPattern = {
  id: string;
  number: number;
  formLabel: string;
  group: string;
  rootArity: number;
  past: string;
  imperfect: string;
  examplePast: string;
  exampleImperfect: string;
  status: 'source-verified';
  sourceLocations: string[];
};

export type RootSplitExample<T> = T & { split: 'train' | 'test' };
export type PatternNormalizationEvidence = 'source-form-verified' | 'source-label-only' | 'source-form-mismatch';

export type NormalizedPatternLabel = {
  label: string;
  sourceLabel: string;
  imperfectPattern?: string;
  evidence: PatternNormalizationEvidence;
};

export type MorphologyTrainingExample = {
  form: string;
  root: string;
  pattern: string;
  sourcePattern?: string;
  imperfectPattern?: string;
  patternEvidence?: PatternNormalizationEvidence;
  datasetVariant?: 'lemma' | 'selected-conjugations';
  split: 'train' | 'test';
  datasetId: string;
  datasetLabel: string;
};

export type RootHoldoutTaskMetrics = {
  forms: number;
  covered: number;
  rootCandidateCorrect: number;
  uniqueRootCorrect: number;
  patternAndRootCandidateCorrect: number;
  rootCandidateRecallPercent: number | null;
  uniqueRootAccuracyPercent: number | null;
  patternAndRootCandidateRecallPercent: number | null;
};

export type RootHoldoutRuleEvaluation = {
  seed: string;
  testFraction: number;
  trainRootCount: number;
  testRootCount: number;
  heldOutRoots: string[];
  testParadigmCount: number;
  past: RootHoldoutTaskMetrics;
  imperfect: RootHoldoutTaskMetrics;
  note: string;
};

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/gu;
const DIACRITIC_TEST = /[\u0610-\u061A\u064B-\u065F\u0670-\u06ED]/u;
const DIACRITIC_CHARACTER = /^[\u0610-\u061A\u064B-\u065F\u0670-\u06ED]$/u;
const ARABIC_LETTER_CHARACTER = /^[\u0621-\u064A\u0671\u06CC]$/u;
const TATWEEL = /\u0640/gu;
const MAX_LEXICON_CANDIDATES = 12;

const LOOKUP_FOLDS: Array<[RegExp, string]> = [
  [/[أإآٱ]/gu, 'ا'],
  [/ؤ/gu, 'و'],
  [/ئ/gu, 'ي'],
  [/ى/gu, 'ي'],
];

const AR_CONJUGATION = arConjugationData as unknown as { paradigms: ArabicParadigm[] };
const OPENARABEE_PATTERNS = openArabeePatternData as unknown as { patterns: DerivationPattern[] };

export const AR_CONJUGATION_PARADIGMS = AR_CONJUGATION.paradigms;
export const OPENARABEE_TRILITERAL_PATTERNS = OPENARABEE_PATTERNS.patterns;
export const AR_CONJUGATION_DATASET_ID = 'ar-conjugation:b9f648cac5ff871a39dea6c68ca7060831fb1a66';
export const AR_CONJUGATION_DATASET_LABEL = 'Wael Tellat · ar-conjugation (2026) · CC BY 4.0';
export const ROOT_HOLDOUT_SEED = 'miyaar-ar-conjugation-root-holdout-v1';
export const ROOT_HOLDOUT_TEST_FRACTION = 0.2;

function stripArabicDiacritics(text: string): string {
  return text.normalize('NFC').replace(DIACRITICS, '').replace(TATWEEL, '');
}

function normalizeMarkedArabic(text: string): string {
  let normalized = text.normalize('NFC').replace(TATWEEL, '');
  for (const [pattern, replacement] of LOOKUP_FOLDS) normalized = normalized.replace(pattern, replacement);
  return normalized;
}

function normalizeBareArabic(text: string): string {
  let normalized = stripArabicDiacritics(text);
  for (const [pattern, replacement] of LOOKUP_FOLDS) normalized = normalized.replace(pattern, replacement);
  return normalized;
}

function hasDiacritics(text: string): boolean {
  return DIACRITIC_TEST.test(text);
}

function parseArabicSegments(text: string): Array<{ letter: string; marks: string[] }> {
  const segments: Array<{ letter: string; marks: string[] }> = [];
  for (const character of Array.from(text.normalize('NFC'))) {
    if (ARABIC_LETTER_CHARACTER.test(character)) {
      segments.push({ letter: character, marks: [] });
    } else if (DIACRITIC_CHARACTER.test(character) && segments.length > 0) {
      segments[segments.length - 1]?.marks.push(character);
    }
  }
  return segments;
}

function arabicLetters(text: string): string[] {
  return Array.from(stripArabicDiacritics(text)).filter((character) => ARABIC_LETTER_CHARACTER.test(character));
}

function isArabicMorphemeText(text: string): boolean {
  const characters = Array.from(text);
  return characters.length > 0 && characters.every((character) =>
    ARABIC_LETTER_CHARACTER.test(character) || DIACRITIC_CHARACTER.test(character) || character === 'ـ',
  );
}

/** Canonical key for grouping examples; deliberately does not fold hamza seats. */
export function canonicalRootKey(root: string): string {
  return arabicLetters(root).join('').normalize('NFC');
}

/** The current rule coverage intentionally abstains on weak, hamzated, and geminate roots. */
export function isSoundTriliteralRoot(root: string): boolean {
  const radicals = arabicLetters(root);
  return radicals.length === 3
    && !radicals.some((letter) => 'اويىءأإآؤئٱ'.includes(letter))
    && radicals[1] !== radicals[2];
}

function hashRoot(seed: string, root: string): number {
  let hash = 0x811c9dc5;
  const input = `${seed}\u0000${root}`;
  for (const character of input) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Assigns every example of a root to one side. The test roots are selected by a
 * stable seeded hash, so a root's multiple paradigms cannot straddle the split.
 */
export function splitExamplesByRoot<T extends { root: string }>(
  examples: readonly T[],
  testFraction = ROOT_HOLDOUT_TEST_FRACTION,
  seed = ROOT_HOLDOUT_SEED,
): Array<RootSplitExample<T>> {
  const uniqueRoots = Array.from(new Set(
    examples.map((example) => canonicalRootKey(example.root)).filter(Boolean),
  ));
  const orderedRoots = uniqueRoots.sort((left, right) => {
    const difference = hashRoot(seed, left) - hashRoot(seed, right);
    return difference || left.localeCompare(right);
  });
  const boundedFraction = Math.max(0, Math.min(testFraction, 1));
  const testCount = orderedRoots.length > 1 && boundedFraction > 0
    ? Math.min(orderedRoots.length - 1, Math.max(1, Math.round(orderedRoots.length * boundedFraction)))
    : 0;
  const testRoots = new Set(orderedRoots.slice(0, testCount));

  return examples.map((example) => ({
    ...example,
    split: testRoots.has(canonicalRootKey(example.root)) ? 'test' as const : 'train' as const,
  }));
}

function sourcePage(paradigm: ArabicParadigm): string {
  const page = paradigm.source.printed_page ?? paradigm.source.page;
  return page ? `ص ${page}` : 'موضع الصفحة غير مسجّل';
}

function cellLabel(field: string, person: string): string {
  const fieldLabels: Record<string, string> = {
    past: 'ماضٍ معلوم',
    past_pass: 'ماضٍ مجهول',
    ind: 'مضارع معلوم',
    ind_pass: 'مضارع مجهول',
    imp: 'أمر',
  };
  return `${fieldLabels[field] ?? field} · ${person}`;
}

type MutableCandidate = MorphologyCandidate & { evidence: string[] };

type Index = Map<string, Map<string, MutableCandidate>>;

function addToIndex(index: Index, key: string, candidate: MorphologyCandidate, groupKey: string): void {
  const candidates = index.get(key) ?? new Map<string, MutableCandidate>();
  const existing = candidates.get(groupKey);
  if (existing) {
    for (const evidence of candidate.evidence) {
      if (!existing.evidence.includes(evidence)) existing.evidence.push(evidence);
    }
  } else {
    candidates.set(groupKey, { ...candidate, evidence: [...candidate.evidence] });
  }
  index.set(key, candidates);
}

function expandCell(value: string | string[] | null | undefined): string[] {
  if (typeof value === 'string') return value ? [value] : [];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
  return [];
}

function buildLexiconIndexes(): { marked: Index; bare: Index } {
  const marked: Index = new Map();
  const bare: Index = new Map();
  for (const paradigm of AR_CONJUGATION_PARADIGMS) {
    if (paradigm.recordType !== 'lexical-paradigm' || paradigm.root === 'فعل') continue;
    const source = `ar-conjugation · ${paradigm.id} · ${sourcePage(paradigm)}`;
    const addSurface = (surface: string, pattern: string, patternCode: string, label: string, kind: string) => {
      const candidate: MorphologyCandidate = {
        root: paradigm.root,
        pattern,
        patternCode,
        label,
        source,
        origin: 'dataset',
        evidence: [kind],
      };
      const groupKey = `${paradigm.id}|${paradigm.root}|${pattern}|${patternCode}`;
      addToIndex(marked, normalizeMarkedArabic(surface), candidate, groupKey);
      addToIndex(bare, normalizeBareArabic(surface), candidate, groupKey);
    };

    for (const [field, cells] of Object.entries(paradigm.conjugation ?? {})) {
      if (!cells || typeof cells !== 'object') continue;
      for (const [person, value] of Object.entries(cells)) {
        for (const surface of expandCell(value)) {
          addSurface(surface, paradigm.wazn, paradigm.form, cellLabel(field, person), `${field}:${person}`);
        }
      }
    }

    const derived = paradigm.derived;
    for (const [field, typeLabel] of [
      ['masdar', 'مصدر'],
      ['active_participle', 'اسم فاعل'],
      ['passive_participle', 'اسم مفعول'],
    ] as const) {
      for (const surface of expandCell(derived?.[field])) {
        addSurface(surface, `${typeLabel} · ${paradigm.wazn}`, `${paradigm.form}:${field}`, typeLabel, `derived:${field}`);
      }
    }
  }
  return { marked, bare };
}

const LEXICON_INDEXES = buildLexiconIndexes();

function indexValues(index: Index, key: string): MorphologyCandidate[] {
  const values = Array.from(index.get(key)?.values() ?? []);
  return values.map((candidate) => ({
    ...candidate,
    evidence: candidate.evidence.slice(0, 4),
  }));
}

export function lookupLicensedMorphology(word: string): LexiconLookup {
  const markedMatches = indexValues(LEXICON_INDEXES.marked, normalizeMarkedArabic(word));
  if (markedMatches.length > 0) {
    return {
      candidates: markedMatches.slice(0, MAX_LEXICON_CANDIDATES),
      totalCandidates: markedMatches.length,
      evidence: 'dataset-marked',
    };
  }

  const bareMatches = indexValues(LEXICON_INDEXES.bare, normalizeBareArabic(word));
  if (bareMatches.length > 0) {
    return {
      candidates: bareMatches.slice(0, MAX_LEXICON_CANDIDATES),
      totalCandidates: bareMatches.length,
      evidence: hasDiacritics(word) ? 'dataset-bare-fallback' : 'dataset-unvocalized',
    };
  }
  return { candidates: [], totalCandidates: 0, evidence: 'no-dataset-match' };
}

function literalLettersMatch(input: string, template: string): boolean {
  if (input === template) return true;
  if (template === 'ا') return 'أإآٱ'.includes(input);
  if (template === 'أ') return 'أإآٱ'.includes(input);
  return false;
}

function marksMatch(inputMarks: string[], templateMarks: string[]): boolean {
  if (inputMarks.length === 0) return true;
  const input = [...inputMarks].sort().join('');
  const template = [...templateMarks].sort().join('');
  return input === template;
}

function matchTemplate(
  wordSegments: Array<{ letter: string; marks: string[] }>,
  template: string,
): string | null {
  const templateSegments = parseArabicSegments(template);
  if (wordSegments.length !== templateSegments.length) return null;

  const root: string[] = [];
  for (let index = 0; index < templateSegments.length; index += 1) {
    const observed = wordSegments[index];
    const expected = templateSegments[index];
    if (!observed || !expected || !marksMatch(observed.marks, expected.marks)) return null;
    if ('فعل'.includes(expected.letter)) {
      root.push(observed.letter);
      continue;
    }
    if (!literalLettersMatch(observed.letter, expected.letter)) return null;
  }

  const candidateRoot = root.join('').normalize('NFC');
  return isSoundTriliteralRoot(candidateRoot) ? candidateRoot : null;
}

function ruleTenseLabel(tense: 'past' | 'imperfect'): string {
  return tense === 'past' ? 'ماضٍ، الغائب المفرد المذكر' : 'مضارع، الغائب المفرد المذكر';
}

/** Reverse-match only the source-verified triliteral templates, without lexicon fallback. */
export function analyzeWithDerivationRules(word: string): MorphologyCandidate[] {
  const trimmed = word.trim();
  if (!isArabicMorphemeText(trimmed)) return [];
  const segments = parseArabicSegments(trimmed);
  if (segments.length === 0) return [];
  const hasAnyMarks = segments.some((segment) => segment.marks.length > 0);
  const candidates: MorphologyCandidate[] = [];
  const seen = new Set<string>();

  for (const rule of OPENARABEE_TRILITERAL_PATTERNS) {
    if (rule.status !== 'source-verified' || rule.rootArity !== 3) continue;
    for (const tense of ['past', 'imperfect'] as const) {
      const root = matchTemplate(segments, rule[tense]);
      if (!root) continue;
      const key = `${root}|${rule.id}|${tense}`;
      if (seen.has(key)) continue;
      seen.add(key);
      candidates.push({
        root,
        pattern: `${rule.past} / ${rule.imperfect}`,
        patternCode: rule.id,
        label: ruleTenseLabel(tense),
        source: `OpenArabee · ${rule.id} · ${rule.sourceLocations.join('، ')}`,
        origin: 'deterministic-rule',
        evidence: [hasAnyMarks ? 'مطابقة مع التشكيل المتاح' : 'مطابقة الرسم غير المشكول'],
        ruleId: rule.id,
        tense,
      });
    }
  }
  return candidates;
}

function instantiateTemplate(template: string, root: string): string | null {
  const radicals = arabicLetters(root);
  if (!isSoundTriliteralRoot(radicals.join(''))) return null;
  const segments = parseArabicSegments(template);
  let radicalIndex = 0;
  let output = '';
  for (const segment of segments) {
    if ('فعل'.includes(segment.letter)) {
      const radical = radicals[radicalIndex];
      if (!radical) return null;
      output += radical;
      radicalIndex += 1;
    } else {
      output += segment.letter;
    }
    output += segment.marks.join('');
  }
  return radicalIndex === 3 ? output : null;
}

/** Apply one listed pattern to a sound triliteral root; weak/hamzated roots abstain. */
export function deriveWithPattern(
  root: string,
  patternId: string,
  tense: 'past' | 'imperfect',
): string | null {
  if (!isArabicMorphemeText(root)) return null;
  const rule = OPENARABEE_TRILITERAL_PATTERNS.find((item) => item.id === patternId);
  if (!rule || rule.status !== 'source-verified' || rule.rootArity !== 3) return null;
  return instantiateTemplate(rule[tense], root);
}

/** Standard vocalized triliteral templates for common derived forms. */
const TRILITERAL_FORM_TEMPLATES: Record<string, { past: string; imperfect: string }> = {
  II: { past: 'فَعَّلَ', imperfect: 'يُفَعِّلُ' },
  III: { past: 'فَاعَلَ', imperfect: 'يُفَاعِلُ' },
  IV: { past: 'أَفْعَلَ', imperfect: 'يُفْعِلُ' },
  V: { past: 'تَفَعَّلَ', imperfect: 'يَتَفَعَّلُ' },
  VI: { past: 'تَفَاعَلَ', imperfect: 'يَتَفَاعَلُ' },
  VII: { past: 'اِنْفَعَلَ', imperfect: 'يَنْفَعِلُ' },
  VIII: { past: 'اِفْتَعَلَ', imperfect: 'يَفْتَعِلُ' },
  IX: { past: 'اِفْعَلَّ', imperfect: 'يَفْعَلُّ' },
  X: { past: 'اِسْتَفْعَلَ', imperfect: 'يَسْتَفْعِلُ' },
};

const FORM_I_PAST_VOWELS: Record<string, string> = { a: 'فَعَلَ', i: 'فَعِلَ', u: 'فَعُلَ' };
const FORM_I_IMPERFECT_VOWELS: Record<string, string> = { a: 'يَفْعَلُ', i: 'يَفْعِلُ', u: 'يَفْعُلُ' };

function patternSkeleton(value: string): string {
  return stripArabicDiacritics(value).replace(/[\s/·]/gu, '');
}

/**
 * Build a readable, fully vocalized past template only when the source's own
 * form metadata agrees. Keep a Form I imperfect template separate from the
 * weight label, preserve the raw source label, and abstain on mismatches.
 */
export function getNormalizedPatternLabel(paradigm: Pick<ArabicParadigm, 'form' | 'vowels' | 'wazn'>): NormalizedPatternLabel {
  let past: string | undefined;
  let imperfect: string | undefined;

  if (paradigm.form === 'I') {
    const vowels = paradigm.vowels;
    if (vowels?.past && vowels.nonpast) {
      past = FORM_I_PAST_VOWELS[vowels.past];
      imperfect = FORM_I_IMPERFECT_VOWELS[vowels.nonpast];
    }
  } else {
    const templates = TRILITERAL_FORM_TEMPLATES[paradigm.form];
    past = templates?.past;
    imperfect = templates?.imperfect;
  }

  if (!past || !imperfect) {
    return { label: paradigm.wazn, sourceLabel: paradigm.wazn, evidence: 'source-label-only' };
  }

  const expectedSource = paradigm.form === 'I' ? `${past}${imperfect}` : past;
  if (patternSkeleton(paradigm.wazn) !== patternSkeleton(expectedSource)) {
    return { label: paradigm.wazn, sourceLabel: paradigm.wazn, evidence: 'source-form-mismatch' };
  }

  return {
    label: past,
    sourceLabel: paradigm.wazn,
    imperfectPattern: paradigm.form === 'I' ? imperfect : undefined,
    evidence: 'source-form-verified',
  };
}

/** Normalize old locally stored dataset examples, while leaving user labels alone. */
export function normalizeLicensedTrainingExample<T extends {
  form: string;
  root: string;
  pattern: string;
  datasetId?: string;
  datasetLabel?: string;
  sourcePattern?: string;
  imperfectPattern?: string;
  patternEvidence?: PatternNormalizationEvidence;
  datasetVariant?: 'lemma' | 'selected-conjugations';
}>(example: T): T & {
  sourcePattern?: string;
  imperfectPattern?: string;
  patternEvidence?: PatternNormalizationEvidence;
  datasetVariant?: 'lemma' | 'selected-conjugations';
} {
  if (example.datasetId !== AR_CONJUGATION_DATASET_ID) return example;

  const matchingParadigm = AR_CONJUGATION_PARADIGMS.find((paradigm) => {
    if (paradigm.recordType !== 'lexical-paradigm'
      || canonicalRootKey(paradigm.root) !== canonicalRootKey(example.root)) return false;
    if (example.datasetLabel?.includes(` · ${paradigm.id} ·`)) return true;
    const isLemma = paradigm.lemma === example.form;
    const labelMatches = paradigm.wazn === example.sourcePattern || paradigm.wazn === example.pattern;
    return isLemma && labelMatches;
  });
  if (!matchingParadigm) return example;

  const normalized = getNormalizedPatternLabel(matchingParadigm);
  return {
    ...example,
    pattern: normalized.label,
    sourcePattern: normalized.sourceLabel,
    imperfectPattern: normalized.imperfectPattern,
    patternEvidence: normalized.evidence,
    datasetVariant: example.datasetVariant ?? (matchingParadigm.lemma === example.form ? 'lemma' : 'selected-conjugations'),
  };
}

export function buildLicensedMorphologyTrainingSet(): MorphologyTrainingExample[] {
  const examples = AR_CONJUGATION_PARADIGMS
    .filter((paradigm) => paradigm.recordType === 'lexical-paradigm' && paradigm.root !== 'فعل')
    .map((paradigm) => {
      const normalized = getNormalizedPatternLabel(paradigm);
      return {
        form: paradigm.lemma,
        root: paradigm.root,
        pattern: normalized.label,
        sourcePattern: normalized.sourceLabel,
        imperfectPattern: normalized.imperfectPattern,
        patternEvidence: normalized.evidence,
        datasetVariant: 'lemma' as const,
        datasetId: AR_CONJUGATION_DATASET_ID,
        datasetLabel: `${AR_CONJUGATION_DATASET_LABEL} · ${paradigm.id} · ${sourcePage(paradigm)}`,
      };
    });
  return splitExamplesByRoot(examples).map((example) => ({ ...example }));
}

const SELECTED_CONJUGATION_CELLS = [
  { field: 'ind', person: '3ms' },
  { field: 'imp', person: '2ms' },
] as const;

/** A compact, sourced augmentation: active 3ms imperfect and 2ms imperative forms. */
export function buildLicensedConjugationTrainingSet(): MorphologyTrainingExample[] {
  const additions: Array<Omit<MorphologyTrainingExample, 'split'>> = [];
  const byExampleKey = new Map<string, Omit<MorphologyTrainingExample, 'split'>>();

  for (const paradigm of AR_CONJUGATION_PARADIGMS) {
    if (paradigm.recordType !== 'lexical-paradigm' || paradigm.root === 'فعل') continue;
    const normalized = getNormalizedPatternLabel(paradigm);
    for (const cell of SELECTED_CONJUGATION_CELLS) {
      const forms = expandCell(paradigm.conjugation[cell.field]?.[cell.person]);
      for (const form of forms) {
        const key = `${form}|${canonicalRootKey(paradigm.root)}|${normalized.label}`;
        const cellLabel = `${cell.field}.${cell.person}`;
        const sourceLabel = `${AR_CONJUGATION_DATASET_LABEL} · ${paradigm.id} · ${sourcePage(paradigm)} · ${cellLabel}`;
        const existing = byExampleKey.get(key);
        if (existing) {
          if (!existing.datasetLabel.includes(cellLabel)) existing.datasetLabel += ` · ${cellLabel}`;
          continue;
        }
        const example: Omit<MorphologyTrainingExample, 'split'> = {
          form,
          root: paradigm.root,
          pattern: normalized.label,
          sourcePattern: normalized.sourceLabel,
          imperfectPattern: normalized.imperfectPattern,
          patternEvidence: normalized.evidence,
          datasetVariant: 'selected-conjugations',
          datasetId: AR_CONJUGATION_DATASET_ID,
          datasetLabel: sourceLabel,
        };
        byExampleKey.set(key, example);
        additions.push(example);
      }
    }
  }

  const baseExamples = buildLicensedMorphologyTrainingSet().map(({ split: _split, ...example }) => example);
  return splitExamplesByRoot([...baseExamples, ...additions])
    .filter((example) => example.datasetVariant === 'selected-conjugations')
    .map((example) => ({ ...example }));
}

const FORM_TO_PATTERN_NUMBER: Record<string, number> = {
  IV: 7,
  II: 8,
  III: 9,
  VII: 10,
  VIII: 11,
  IX: 12,
  V: 13,
  VI: 14,
  X: 15,
  XII: 16,
  XIII: 17,
  XI: 18,
};

const FORM_I_VOWELS: Array<{ number: number; past: string; nonpast: string }> = [
  { number: 1, past: 'a', nonpast: 'u' },
  { number: 2, past: 'a', nonpast: 'i' },
  { number: 3, past: 'a', nonpast: 'a' },
  { number: 4, past: 'i', nonpast: 'a' },
  { number: 5, past: 'u', nonpast: 'u' },
  { number: 6, past: 'i', nonpast: 'i' },
];

function expectedPatternId(paradigm: ArabicParadigm): string | null {
  let number: number | undefined;
  if (paradigm.form === 'I') {
    const vowels = paradigm.vowels;
    if (!vowels?.past || !vowels.nonpast) return null;
    number = FORM_I_VOWELS.find((pair) => pair.past === vowels.past && pair.nonpast === vowels.nonpast)?.number;
  } else {
    number = FORM_TO_PATTERN_NUMBER[paradigm.form];
  }
  return number ? `bina-${String(number).padStart(2, '0')}` : null;
}

function percentage(correct: number, total: number): number | null {
  return total ? Math.round((correct / total) * 100) : null;
}

function evaluateTask(
  examples: Array<{ paradigm: ArabicParadigm; patternId: string }>,
  tense: 'past' | 'imperfect',
  heldOutRoots: Set<string>,
): RootHoldoutTaskMetrics {
  const testExamples = examples.filter((example) => heldOutRoots.has(canonicalRootKey(example.paradigm.root)));
  let covered = 0;
  let rootCandidateCorrect = 0;
  let uniqueRootCorrect = 0;
  let patternAndRootCandidateCorrect = 0;

  for (const { paradigm, patternId } of testExamples) {
    const sourceField = tense === 'past' ? 'past' : 'ind';
    const surface = paradigm.conjugation[sourceField]?.['3ms'];
    if (typeof surface !== 'string') continue;
    const candidates = analyzeWithDerivationRules(surface).filter((candidate) => candidate.tense === tense);
    if (candidates.length > 0) covered += 1;
    if (candidates.some((candidate) => canonicalRootKey(candidate.root) === canonicalRootKey(paradigm.root))) {
      rootCandidateCorrect += 1;
    }
    const candidateRoots = new Set(candidates.map((candidate) => canonicalRootKey(candidate.root)));
    if (candidateRoots.size === 1 && candidateRoots.has(canonicalRootKey(paradigm.root))) uniqueRootCorrect += 1;
    if (candidates.some((candidate) => candidate.ruleId === patternId
      && canonicalRootKey(candidate.root) === canonicalRootKey(paradigm.root))) {
      patternAndRootCandidateCorrect += 1;
    }
  }

  const forms = testExamples.length;
  return {
    forms,
    covered,
    rootCandidateCorrect,
    uniqueRootCorrect,
    patternAndRootCandidateCorrect,
    rootCandidateRecallPercent: percentage(rootCandidateCorrect, forms),
    uniqueRootAccuracyPercent: percentage(uniqueRootCorrect, forms),
    patternAndRootCandidateRecallPercent: percentage(patternAndRootCandidateCorrect, forms),
  };
}

/**
 * Fixed out-of-root evaluation of the deterministic templates. The licensed
 * corpus supplies gold labels only; its lookup index is not consulted here.
 */
export function evaluateRulesOnHeldOutRoots(): RootHoldoutRuleEvaluation {
  const eligible = AR_CONJUGATION_PARADIGMS
    .filter((paradigm) => paradigm.recordType === 'lexical-paradigm'
      && paradigm.root !== 'فعل'
      && isSoundTriliteralRoot(paradigm.root))
    .map((paradigm) => ({ paradigm, patternId: expectedPatternId(paradigm) }))
    .filter((value): value is { paradigm: ArabicParadigm; patternId: string } => value.patternId !== null);
  const rootSplit = splitExamplesByRoot(eligible.map(({ paradigm }) => ({ root: paradigm.root })));
  const heldOutRoots = new Set(rootSplit.filter((item) => item.split === 'test').map((item) => canonicalRootKey(item.root)));
  const allRoots = new Set(eligible.map(({ paradigm }) => canonicalRootKey(paradigm.root)));
  const testParadigms = eligible.filter(({ paradigm }) => heldOutRoots.has(canonicalRootKey(paradigm.root)));

  return {
    seed: ROOT_HOLDOUT_SEED,
    testFraction: ROOT_HOLDOUT_TEST_FRACTION,
    trainRootCount: allRoots.size - heldOutRoots.size,
    testRootCount: heldOutRoots.size,
    heldOutRoots: Array.from(heldOutRoots).sort(),
    testParadigmCount: testParadigms.length,
    past: evaluateTask(eligible, 'past', heldOutRoots),
    imperfect: evaluateTask(eligible, 'imperfect', heldOutRoots),
    note: 'Candidate recall, not top-1 ranking. Fixed templates are evaluated without lexicon lookup; only sound triliteral roots and 3ms past/3ms imperfect forms are in scope.',
  };
}

export const ROOT_HELDOUT_RULE_EVALUATION = evaluateRulesOnHeldOutRoots();
