import { extractArabicLetterSequence } from './arabicLab.ts';

export type LetterMeaningScope = 'independent-letter' | 'root-context';
export type LetterPosition = 'any' | 'initial' | 'medial' | 'final';

/** A researcher-authored computational entry linked to a separately stored primary-source quotation. */
export type LetterMeaningHypothesis = {
  id: string;
  sourceId: string;
  letter: string;
  scope: LetterMeaningScope;
  position: LetterPosition;
  researcherInterpretation: string;
  semanticMotifs: string[];
  modelReady: boolean;
  createdAt: string;
};

/** Full researcher-authored input snapshot retained with a saved generation for later auditing. */
export type HeritageHypothesisSnapshot = Pick<
  LetterMeaningHypothesis,
  'id' | 'sourceId' | 'letter' | 'scope' | 'position' | 'researcherInterpretation' | 'semanticMotifs' | 'modelReady' | 'createdAt'
>;

export type HeritageMotifOption = {
  motif: string;
  support: number;
  probability: number;
  hypothesisIds: string[];
};

export type HeritageMeaningModel = {
  sourceId: string;
  scope: LetterMeaningScope;
  hypothesisCount: number;
  motifCount: number;
  hypothesisIds: string[];
  byLetter: Array<{
    letter: string;
    positions: Array<{
      position: LetterPosition;
      totalMotifs: number;
      options: HeritageMotifOption[];
    }>;
  }>;
};

export type GeneratedMeaningComponent = {
  position: number;
  positionType: LetterPosition;
  letter: string;
  motif: string;
  support: number;
  probability: number;
  hypothesisIds: string[];
};

export type GeneratedMeaningCandidate = {
  text: string;
  /** Product of source-specific empirical motif frequencies; not a probability that the interpretation is true. */
  modelScore: number;
  components: GeneratedMeaningComponent[];
};

export type HeritageCoverageStatus = 'exact' | 'general-fallback' | 'missing';

/** One row per occurrence in the entered sequence, including repeated letters. */
export type HeritagePositionCoverage = {
  position: number;
  letter: string;
  requestedPosition: LetterPosition;
  resolvedPosition: LetterPosition | null;
  status: HeritageCoverageStatus;
  motifCount: number;
  motifAssignmentCount: number;
  hypothesisCount: number;
};

export type HeritageCoverageReport = {
  positions: HeritagePositionCoverage[];
  exactCount: number;
  fallbackCount: number;
  missingCount: number;
  coveredCount: number;
};

export type HeritageGenerationResult = {
  input: string;
  letters: string[];
  missing: Array<{ letter: string; position: LetterPosition }>;
  coverage: HeritageCoverageReport;
  candidates: GeneratedMeaningCandidate[];
};

const POSITION_ORDER: Record<LetterPosition, number> = {
  any: 0,
  initial: 1,
  medial: 2,
  final: 3,
};

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function isLetterPosition(value: string): value is LetterPosition {
  return value === 'any' || value === 'initial' || value === 'medial' || value === 'final';
}

function eligibleHypothesis(
  hypothesis: LetterMeaningHypothesis,
  sourceId: string,
  scope: LetterMeaningScope,
): boolean {
  return hypothesis.modelReady
    && hypothesis.sourceId === sourceId
    && hypothesis.scope === scope
    && hypothesis.researcherInterpretation.trim().length > 0
    && isLetterPosition(hypothesis.position)
    && (scope !== 'independent-letter' || hypothesis.position === 'any');
}

function normalizedHypothesisData(hypothesis: LetterMeaningHypothesis) {
  const letters = extractArabicLetterSequence(hypothesis.letter);
  const motifs = Array.from(new Set((Array.isArray(hypothesis.semanticMotifs) ? hypothesis.semanticMotifs : [])
    .map((motif) => motif.trim())
    .filter(Boolean)));
  return letters.length === 1 && motifs.length > 0
    ? { letter: letters[0] as string, position: hypothesis.position, motifs }
    : null;
}

/** Stable signature for checking whether a stored training run still matches its source-grounded inputs. */
export function heritageModelSignature(
  hypotheses: LetterMeaningHypothesis[],
  sourceId: string,
  scope: LetterMeaningScope,
): string {
  const rows = hypotheses
    .filter((hypothesis) => eligibleHypothesis(hypothesis, sourceId, scope))
    .map((hypothesis) => {
      const normalized = normalizedHypothesisData(hypothesis);
      return normalized
        ? [hypothesis.id, normalized.letter, normalized.position, normalized.motifs, hypothesis.researcherInterpretation.trim()]
        : null;
    })
    .filter((row): row is [string, string, LetterPosition, string[], string] => row !== null)
    .sort((left, right) => compareText(left[0], right[0]));
  return JSON.stringify([sourceId, scope, rows]);
}

/**
 * Compile only explicitly approved, source-linked hypotheses into a source-specific categorical model.
 * Different sources, scopes, and stated letter positions are never pooled.
 */
export function trainHeritageMeaningModel(
  hypotheses: LetterMeaningHypothesis[],
  sourceId: string,
  scope: LetterMeaningScope,
): HeritageMeaningModel | null {
  const counts = new Map<string, Map<LetterPosition, Map<string, { support: number; hypothesisIds: Set<string> }>>>();
  const trainedHypothesisIds = new Set<string>();
  let motifCount = 0;

  for (const hypothesis of hypotheses) {
    if (!eligibleHypothesis(hypothesis, sourceId, scope)) continue;
    const normalized = normalizedHypothesisData(hypothesis);
    if (!normalized) continue;
    trainedHypothesisIds.add(hypothesis.id);

    let positions = counts.get(normalized.letter);
    if (!positions) {
      positions = new Map();
      counts.set(normalized.letter, positions);
    }
    let options = positions.get(normalized.position);
    if (!options) {
      options = new Map();
      positions.set(normalized.position, options);
    }
    for (const motif of normalized.motifs) {
      const option = options.get(motif) ?? { support: 0, hypothesisIds: new Set<string>() };
      option.support += 1;
      option.hypothesisIds.add(hypothesis.id);
      options.set(motif, option);
      motifCount += 1;
    }
  }

  if (trainedHypothesisIds.size === 0) return null;

  const byLetter = Array.from(counts.entries())
    .sort(([left], [right]) => compareText(left, right))
    .map(([letter, positions]) => ({
      letter,
      positions: Array.from(positions.entries())
        .sort(([left], [right]) => POSITION_ORDER[left] - POSITION_ORDER[right])
        .map(([position, options]) => {
          const totalMotifs = Array.from(options.values()).reduce((total, option) => total + option.support, 0);
          const motifOptions = Array.from(options.entries())
            .map(([motif, option]) => ({
              motif,
              support: option.support,
              probability: option.support / totalMotifs,
              hypothesisIds: Array.from(option.hypothesisIds).sort(),
            }))
            .sort((left, right) => right.support - left.support || compareText(left.motif, right.motif));
          return { position, totalMotifs, options: motifOptions };
        }),
    }));

  return {
    sourceId,
    scope,
    hypothesisCount: trainedHypothesisIds.size,
    motifCount,
    hypothesisIds: Array.from(trainedHypothesisIds).sort(),
    byLetter,
  };
}

function requestedPosition(index: number, length: number, scope: LetterMeaningScope): LetterPosition {
  if (scope === 'independent-letter' || length <= 1) return 'any';
  if (index === 0) return 'initial';
  if (index === length - 1) return 'final';
  return 'medial';
}

type ResolvedAvailablePosition = {
  position: number;
  letter: string;
  requestedPosition: LetterPosition;
  resolvedPosition: LetterPosition;
  status: 'exact' | 'general-fallback';
  options: HeritageMotifOption[];
};

type ResolvedMissingPosition = {
  position: number;
  letter: string;
  requestedPosition: LetterPosition;
  resolvedPosition: null;
  status: 'missing';
  options: [];
};

type ResolvedInputPosition = ResolvedAvailablePosition | ResolvedMissingPosition;

function resolveInputPositions(model: HeritageMeaningModel, letters: string[]): ResolvedInputPosition[] {
  const available = new Map(model.byLetter.map((entry) => [
    entry.letter,
    new Map(entry.positions.map((position) => [position.position, position.options])),
  ]));

  return letters.map((letter, index) => {
    const byPosition = available.get(letter);
    const requested = requestedPosition(index, letters.length, model.scope);
    const exactOptions = byPosition?.get(requested);
    if (exactOptions?.length) {
      return {
        position: index + 1,
        letter,
        requestedPosition: requested,
        resolvedPosition: requested,
        status: 'exact',
        options: exactOptions,
      };
    }

    const generalOptions = requested === 'any' ? undefined : byPosition?.get('any');
    if (generalOptions?.length) {
      return {
        position: index + 1,
        letter,
        requestedPosition: requested,
        resolvedPosition: 'any',
        status: 'general-fallback',
        options: generalOptions,
      };
    }

    return {
      position: index + 1,
      letter,
      requestedPosition: requested,
      resolvedPosition: null,
      status: 'missing',
      options: [],
    };
  });
}

function summarizeCoverage(resolved: ResolvedInputPosition[]): HeritageCoverageReport {
  const positions: HeritagePositionCoverage[] = resolved.map((entry) => ({
    position: entry.position,
    letter: entry.letter,
    requestedPosition: entry.requestedPosition,
    resolvedPosition: entry.resolvedPosition,
    status: entry.status,
    motifCount: entry.options.length,
    motifAssignmentCount: entry.options.reduce((total, option) => total + option.support, 0),
    hypothesisCount: new Set(entry.options.flatMap((option) => option.hypothesisIds)).size,
  }));
  const exactCount = positions.filter((entry) => entry.status === 'exact').length;
  const fallbackCount = positions.filter((entry) => entry.status === 'general-fallback').length;
  const missingCount = positions.filter((entry) => entry.status === 'missing').length;

  return {
    positions,
    exactCount,
    fallbackCount,
    missingCount,
    coveredCount: exactCount + fallbackCount,
  };
}

/** Inspect every letter occurrence and explain whether it uses an exact, general, or missing rule. */
export function inspectHeritageCoverage(model: HeritageMeaningModel, input: string): HeritageCoverageReport {
  const letters = extractArabicLetterSequence(input);
  return summarizeCoverage(resolveInputPositions(model, letters));
}

/** Generate source-conditioned, ordered motif compositions; uncovered letters are never guessed. */
export function generateHeritageInterpretations(
  model: HeritageMeaningModel,
  input: string,
  maxCandidates = 12,
): HeritageGenerationResult {
  const letters = extractArabicLetterSequence(input);
  const resolved = resolveInputPositions(model, letters);
  const coverage = summarizeCoverage(resolved);
  const missing = Array.from(new Map(resolved
    .filter((entry) => entry.status === 'missing')
    .map((entry) => [`${entry.letter}:${entry.requestedPosition}`, { letter: entry.letter, position: entry.requestedPosition }])).values());

  if (letters.length === 0 || missing.length > 0) {
    return { input, letters, missing, coverage, candidates: [] };
  }

  const limit = Number.isFinite(maxCandidates)
    ? Math.max(1, Math.min(64, Math.floor(maxCandidates)))
    : 12;
  let partials: Array<{ components: GeneratedMeaningComponent[]; modelScore: number }> = [
    { components: [], modelScore: 1 },
  ];

  for (const entry of resolved) {
    if (entry.status === 'missing') continue;
    const expanded = partials.flatMap((partial) => entry.options.map((option) => ({
      modelScore: partial.modelScore * option.probability,
      components: [
        ...partial.components,
        {
          position: entry.position,
          positionType: entry.resolvedPosition,
          letter: entry.letter,
          motif: option.motif,
          support: option.support,
          probability: option.probability,
          hypothesisIds: option.hypothesisIds,
        },
      ],
    })));
    expanded.sort((left, right) => right.modelScore - left.modelScore
      || compareText(
        left.components.map((component) => component.motif).join('|'),
        right.components.map((component) => component.motif).join('|'),
      ));
    partials = expanded.slice(0, limit);
  }

  const candidates = partials.map(({ components, modelScore }) => ({
    modelScore,
    text: `تركيب افتراضي بترتيب الحروف: ${components.map((component) => `${component.letter}: «${component.motif}»`).join(' + ')}`,
    components,
  }));

  return { input, letters, missing, coverage, candidates };
}
