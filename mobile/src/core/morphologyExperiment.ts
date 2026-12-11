import {
  predictHdcClassifier,
  trainHdcClassifier,
  type HdcClassifier,
} from './arabicLab.ts';
import {
  AR_CONJUGATION_DATASET_ID,
  AR_CONJUGATION_DATASET_LABEL,
  AR_CONJUGATION_PARADIGMS,
  ROOT_HELDOUT_RULE_EVALUATION,
  buildLicensedConjugationTrainingSet,
  buildLicensedMorphologyTrainingSet,
  canonicalRootKey,
  getNormalizedPatternLabel,
  splitExamplesByRoot,
  type ArabicParadigm,
  type MorphologyTrainingExample,
} from './morphology.ts';

export type MorphologyRelationKind =
  | 'root-to-lemma'
  | 'lemma-to-past-pattern'
  | 'lemma-to-inflection'
  | 'lemma-to-derived-form';

export type MorphologyRelation = {
  id: string;
  subject: string;
  subjectType: 'root' | 'lemma';
  predicate: string;
  object: string;
  objectType: 'lemma' | 'pattern' | 'surface-form';
  kind: MorphologyRelationKind;
  source: string;
};

export type MorphologyRelationGraph = {
  relations: MorphologyRelation[];
  rootCount: number;
  lemmaCount: number;
  patternCount: number;
  uniqueSurfaceCount: number;
  ambiguousSurfaceCount: number;
  rootLemmaRelations: number;
  lemmaPatternRelations: number;
  inflectionRelations: number;
  derivedFormRelations: number;
  totalRelations: number;
};

export type PatternEvaluationMetrics = {
  total: number;
  correct: number;
  accuracyPercent: number | null;
  macroF1Percent: number | null;
  meanSimilarityPercent: number | null;
  majorityBaselineCorrect: number;
  majorityBaselineAccuracyPercent: number | null;
  trainPatternCount: number;
  testPatternCount: number;
  unseenTestPatternCount: number;
};

export type AutomaticMorphologyExperiment = {
  datasetId: string;
  datasetLabel: string;
  graph: MorphologyRelationGraph;
  patternClassifier: HdcClassifier;
  examples: number;
  trainingExamples: number;
  testExamples: number;
  trainingRoots: number;
  testRoots: number;
  patternEvaluation: PatternEvaluationMetrics;
  ruleEvaluation: {
    testRoots: number;
    pastCorrect: number;
    pastForms: number;
    imperfectCorrect: number;
    imperfectForms: number;
  };
  seed: string;
  testFraction: number;
  note: string;
};

function expand(value: string | string[] | null | undefined): string[] {
  if (typeof value === 'string') return value ? [value] : [];
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.length > 0) : [];
}

function sourcePage(paradigm: ArabicParadigm): string {
  const page = paradigm.source.printed_page ?? paradigm.source.page;
  return page ? `ص ${page}` : 'موضع الصفحة غير مسجّل';
}

function relationSource(paradigm: ArabicParadigm, cell?: string): string {
  return `${AR_CONJUGATION_DATASET_LABEL} · ${paradigm.id} · ${sourcePage(paradigm)}${cell ? ` · ${cell}` : ''}`;
}

const CELL_PREDICATES: Record<string, string> = {
  past: 'صيغة الماضي',
  past_pass: 'صيغة الماضي للمجهول',
  ind: 'صيغة المضارع',
  ind_pass: 'صيغة المضارع للمجهول',
  imp: 'صيغة الأمر',
};

const DERIVED_PREDICATES = [
  ['masdar', 'مصدر'],
  ['active_participle', 'اسم فاعل'],
  ['passive_participle', 'اسم مفعول'],
] as const;

/** Extract only relations explicitly represented by the licensed paradigm fields. */
export function extractLicensedMorphologyRelations(): MorphologyRelationGraph {
  const relations: MorphologyRelation[] = [];
  const roots = new Set<string>();
  const lemmas = new Set<string>();
  const patterns = new Set<string>();
  const surfaces = new Set<string>();
  const rootsBySurface = new Map<string, Set<string>>();
  let rootLemmaRelations = 0;
  let lemmaPatternRelations = 0;
  let inflectionRelations = 0;
  let derivedFormRelations = 0;

  const addSurfaceRoot = (surface: string, root: string) => {
    surfaces.add(surface);
    const key = rootsBySurface.get(surface) ?? new Set<string>();
    key.add(canonicalRootKey(root));
    rootsBySurface.set(surface, key);
  };

  for (const paradigm of AR_CONJUGATION_PARADIGMS) {
    if (paradigm.recordType !== 'lexical-paradigm' || paradigm.root === 'فعل') continue;
    const rootKey = canonicalRootKey(paradigm.root);
    const normalized = getNormalizedPatternLabel(paradigm);
    const source = relationSource(paradigm);
    roots.add(rootKey);
    lemmas.add(paradigm.lemma);
    patterns.add(normalized.label);

    relations.push({
      id: `${paradigm.id}:root-lemma`,
      subject: paradigm.root,
      subjectType: 'root',
      predicate: 'جذر اللمّة',
      object: paradigm.lemma,
      objectType: 'lemma',
      kind: 'root-to-lemma',
      source,
    });
    rootLemmaRelations += 1;

    relations.push({
      id: `${paradigm.id}:lemma-pattern`,
      subject: paradigm.lemma,
      subjectType: 'lemma',
      predicate: 'وزن الماضي',
      object: normalized.label,
      objectType: 'pattern',
      kind: 'lemma-to-past-pattern',
      source,
    });
    lemmaPatternRelations += 1;

    for (const [field, cells] of Object.entries(paradigm.conjugation ?? {})) {
      if (!cells || typeof cells !== 'object') continue;
      for (const [person, value] of Object.entries(cells)) {
        const cell = `${field}.${person}`;
        for (const surface of expand(value)) {
          relations.push({
            id: `${paradigm.id}:${cell}:${relations.length}`,
            subject: paradigm.lemma,
            subjectType: 'lemma',
            predicate: `${CELL_PREDICATES[field] ?? field} · ${person}`,
            object: surface,
            objectType: 'surface-form',
            kind: 'lemma-to-inflection',
            source: relationSource(paradigm, cell),
          });
          inflectionRelations += 1;
          addSurfaceRoot(surface, paradigm.root);
        }
      }
    }

    for (const [field, predicate] of DERIVED_PREDICATES) {
      const derived = paradigm.derived as Record<string, string | string[] | null> | null | undefined;
      for (const surface of expand(derived?.[field])) {
        relations.push({
          id: `${paradigm.id}:derived:${field}:${relations.length}`,
          subject: paradigm.lemma,
          subjectType: 'lemma',
          predicate,
          object: surface,
          objectType: 'surface-form',
          kind: 'lemma-to-derived-form',
          source: relationSource(paradigm, `derived.${field}`),
        });
        derivedFormRelations += 1;
        addSurfaceRoot(surface, paradigm.root);
      }
    }
  }

  return {
    relations,
    rootCount: roots.size,
    lemmaCount: lemmas.size,
    patternCount: patterns.size,
    uniqueSurfaceCount: surfaces.size,
    ambiguousSurfaceCount: Array.from(rootsBySurface.values()).filter((owners) => owners.size > 1).length,
    rootLemmaRelations,
    lemmaPatternRelations,
    inflectionRelations,
    derivedFormRelations,
    totalRelations: relations.length,
  };
}

function exampleKey(example: Pick<MorphologyTrainingExample, 'form' | 'root' | 'pattern'>): string {
  return `${example.form}|${canonicalRootKey(example.root)}|${example.pattern}`;
}

function buildAutomaticTrainingExamples(): MorphologyTrainingExample[] {
  const merged = new Map<string, MorphologyTrainingExample>();
  for (const example of [...buildLicensedMorphologyTrainingSet(), ...buildLicensedConjugationTrainingSet()]) {
    const key = exampleKey(example);
    if (!merged.has(key)) merged.set(key, example);
  }
  const examplesWithoutSplit = Array.from(merged.values()).map(({ split: _split, ...example }) => example);
  return splitExamplesByRoot(examplesWithoutSplit);
}

function evaluatePattern(
  classifier: HdcClassifier,
  training: MorphologyTrainingExample[],
  testing: MorphologyTrainingExample[],
): PatternEvaluationMetrics {
  const trainCounts = new Map<string, number>();
  for (const example of training) trainCounts.set(example.pattern, (trainCounts.get(example.pattern) ?? 0) + 1);
  const majorityLabel = Array.from(trainCounts.entries())
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0]?.[0];
  const trainingLabels = new Set(trainCounts.keys());
  const testLabels = new Set(testing.map((example) => example.pattern));
  const perLabel = new Map<string, { tp: number; fp: number; fn: number }>();
  let correct = 0;
  let similarityTotal = 0;
  let evaluated = 0;
  let majorityBaselineCorrect = 0;

  for (const example of testing) {
    const prediction = predictHdcClassifier(classifier, example.form);
    if (!prediction) continue;
    evaluated += 1;
    similarityTotal += prediction.similarity;
    if (prediction.label === example.pattern) correct += 1;
    if (majorityLabel === example.pattern) majorityBaselineCorrect += 1;

    if (prediction.label === example.pattern) {
      const correctLabel = perLabel.get(example.pattern) ?? { tp: 0, fp: 0, fn: 0 };
      correctLabel.tp += 1;
      perLabel.set(example.pattern, correctLabel);
    } else {
      const predicted = perLabel.get(prediction.label) ?? { tp: 0, fp: 0, fn: 0 };
      const actual = perLabel.get(example.pattern) ?? { tp: 0, fp: 0, fn: 0 };
      predicted.fp += 1;
      actual.fn += 1;
      perLabel.set(prediction.label, predicted);
      perLabel.set(example.pattern, actual);
    }
  }

  const f1Scores = Array.from(testLabels).map((label) => {
    const scores = perLabel.get(label) ?? { tp: 0, fp: 0, fn: 0 };
    const precision = scores.tp + scores.fp ? scores.tp / (scores.tp + scores.fp) : 0;
    const recall = scores.tp + scores.fn ? scores.tp / (scores.tp + scores.fn) : 0;
    return precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  });

  const accuracy = evaluated ? Math.round((correct / evaluated) * 100) : null;
  const majorityAccuracy = evaluated ? Math.round((majorityBaselineCorrect / evaluated) * 100) : null;
  const macroF1 = f1Scores.length ? Math.round((f1Scores.reduce((sum, score) => sum + score, 0) / f1Scores.length) * 100) : null;

  return {
    total: evaluated,
    correct,
    accuracyPercent: accuracy,
    macroF1Percent: macroF1,
    meanSimilarityPercent: evaluated ? Math.round(similarityTotal / evaluated) : null,
    majorityBaselineCorrect,
    majorityBaselineAccuracyPercent: majorityAccuracy,
    trainPatternCount: trainingLabels.size,
    testPatternCount: testLabels.size,
    unseenTestPatternCount: Array.from(testLabels).filter((label) => !trainingLabels.has(label)).length,
  };
}

/**
 * One deterministic, local experiment: extract source-backed relations, build a
 * root-disjoint dataset, train HDC on pattern labels, and compare with a simple
 * majority-class baseline. Root accuracy is deliberately not reported for the
 * unseen-root split because the HDC root classifier is closed-set.
 */
export function runAutomaticMorphologyExperiment(): AutomaticMorphologyExperiment {
  const graph = extractLicensedMorphologyRelations();
  const examples = buildAutomaticTrainingExamples();
  const training = examples.filter((example) => example.split === 'train');
  const testing = examples.filter((example) => example.split === 'test');
  const patternClassifier = trainHdcClassifier(training.map((example) => ({ text: example.form, label: example.pattern })));
  const patternEvaluation = evaluatePattern(patternClassifier, training, testing);
  const trainingRoots = new Set(training.map((example) => canonicalRootKey(example.root)));
  const testRoots = new Set(testing.map((example) => canonicalRootKey(example.root)));

  return {
    datasetId: AR_CONJUGATION_DATASET_ID,
    datasetLabel: AR_CONJUGATION_DATASET_LABEL,
    graph,
    patternClassifier,
    examples: examples.length,
    trainingExamples: training.length,
    testExamples: testing.length,
    trainingRoots: trainingRoots.size,
    testRoots: testRoots.size,
    patternEvaluation,
    ruleEvaluation: {
      testRoots: ROOT_HELDOUT_RULE_EVALUATION.testRootCount,
      pastCorrect: ROOT_HELDOUT_RULE_EVALUATION.past.patternAndRootCandidateCorrect,
      pastForms: ROOT_HELDOUT_RULE_EVALUATION.past.forms,
      imperfectCorrect: ROOT_HELDOUT_RULE_EVALUATION.imperfect.patternAndRootCandidateCorrect,
      imperfectForms: ROOT_HELDOUT_RULE_EVALUATION.imperfect.forms,
    },
    seed: ROOT_HELDOUT_RULE_EVALUATION.seed,
    testFraction: ROOT_HELDOUT_RULE_EVALUATION.testFraction,
    note: 'Morphology relations are read from licensed structured fields, not inferred semantic meanings. Pattern HDC is tested on held-out roots; unseen-root extraction is evaluated with rule candidate recall rather than a closed-set root classifier.',
  };
}
