import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HDC_DIMENSION,
  analyzeText,
  compareHdcRecords,
  comparePoincareForms,
  encodeFeatureSequence,
  evaluateHdcClassifier,
  extractArabicLetterSequence,
  getFeatureBits,
  lookupMorphology,
  normalizeArabic,
  poincareDistance,
  predictHdcClassifier,
  similarityPercent,
  trainHdcClassifier,
} from './arabicLab.ts';
import {
  AR_CONJUGATION_DATASET_ID,
  AR_CONJUGATION_PARADIGMS,
  OPENARABEE_TRILITERAL_PATTERNS,
  ROOT_HELDOUT_RULE_EVALUATION,
  analyzeWithDerivationRules,
  buildLicensedConjugationTrainingSet,
  buildLicensedMorphologyTrainingSet,
  canonicalRootKey,
  deriveWithPattern,
  evaluateRulesOnHeldOutRoots,
  getNormalizedPatternLabel,
  lookupLicensedMorphology,
  normalizeLicensedTrainingExample,
  splitExamplesByRoot,
} from './morphology.ts';
import {
  generateHeritageInterpretations,
  heritageModelSignature,
  inspectHeritageCoverage,
  trainHeritageMeaningModel,
} from './heritageGenerator.ts';
import { resolveRelationalSpans } from './relationalEvidence.ts';
import { extractLicensedMorphologyRelations, runAutomaticMorphologyExperiment } from './morphologyExperiment.ts';
import { ARABIC_WORDNET_SOURCE, lookupArabicWordNet, partOfSpeechArabic } from './arabicWordNet.ts';

test('normalization removes tashkeel and folds selected alef variants', () => {
  assert.equal(normalizeArabic('مَكْتَبَةٌ'), 'مكتبة');
  assert.equal(normalizeArabic('إِسْتِخْرَاج'), 'استخراج');
  assert.equal(normalizeArabic('هٰذَا'), 'هذا');
});

test('Arabic WordNet lookups keep licensed provenance, distinct senses, and typed relation evidence', async () => {
  assert.equal(ARABIC_WORDNET_SOURCE.version, '4.1.0');
  assert.equal(ARABIC_WORDNET_SOURCE.release, 'v4.1.0');
  assert.equal(ARABIC_WORDNET_SOURCE.doi, 'https://doi.org/10.5281/zenodo.18872077');
  assert.match(ARABIC_WORDNET_SOURCE.licenseName, /CC BY 4\.0/u);
  assert.equal(partOfSpeechArabic('n'), 'اسم');

  const lookup = await lookupArabicWordNet('كتاب');
  assert.equal(lookup.matchType, 'unvocalized');
  assert.equal(lookup.totalSenses, 3);
  assert.equal(lookup.senses.length, 3);
  assert.ok(lookup.senses.every((sense) => sense.id.startsWith('awn4-') && sense.definitions.length > 0));
  assert.ok(lookup.senses.some((sense) => sense.relationCount > 0 && sense.relatedSenses.length > 0));
  assert.ok(lookup.senses.some((sense) => sense.relatedSenses.some((related) => related.definition.length > 0)));
});

test('vocalized Arabic WordNet queries use exact lemma matches before unvocalized fallback', async () => {
  const lookup = await lookupArabicWordNet('كَتَبَ');
  assert.equal(lookup.matchType, 'exact-vocalized');
  assert.ok(lookup.totalSenses > 0);
  assert.ok(lookup.senses.every((sense) => sense.lemmas.some((lemma) => lemma === 'كَتَبَ')));

  const mismatchedMarks = await lookupArabicWordNet('كَتُب');
  assert.equal(mismatchedMarks.matchType, 'diacritics-fallback');
  assert.ok(mismatchedMarks.totalSenses > 0);

  const ambiguous = await lookupArabicWordNet('علم');
  assert.equal(ambiguous.matchType, 'unvocalized');
  assert.ok(ambiguous.totalSenses > 1);
  assert.ok(ambiguous.bareSpellingSenses >= ambiguous.totalSenses);
});

test('pinned licensed morphology data retains provenance and a root-disjoint split', () => {
  const lexicalParadigms = AR_CONJUGATION_PARADIGMS.filter((paradigm) => paradigm.recordType === 'lexical-paradigm');
  assert.equal(AR_CONJUGATION_PARADIGMS.length, 495);
  assert.equal(lookupLicensedMorphology('كَتَبَ').evidence, 'dataset-marked');
  assert.equal(lexicalParadigms.length, 482);
  assert.equal(new Set(lexicalParadigms.map((paradigm) => paradigm.root)).size, 387);
  assert.equal(OPENARABEE_TRILITERAL_PATTERNS.length, 18);
  assert.ok(OPENARABEE_TRILITERAL_PATTERNS.every((pattern) => pattern.status === 'source-verified'));

  const training = buildLicensedMorphologyTrainingSet();
  assert.equal(training.length, 482);
  assert.ok(training.every((example) => example.datasetId === AR_CONJUGATION_DATASET_ID));
  assert.ok(training.every((example) => example.datasetLabel.includes('CC BY 4.0')));
  const trainRoots = new Set(training.filter((example) => example.split === 'train').map((example) => canonicalRootKey(example.root)));
  const testRoots = new Set(training.filter((example) => example.split === 'test').map((example) => canonicalRootKey(example.root)));
  assert.equal(trainRoots.size, 310);
  assert.equal(testRoots.size, 77);
  assert.equal([...trainRoots].filter((root) => testRoots.has(root)).length, 0);
  assert.equal(training.filter((example) => example.split === 'train').length, 389);
  assert.equal(training.filter((example) => example.split === 'test').length, 93);
  assert.deepEqual(
    training.map(({ form, root, pattern, split }) => ({ form, root, pattern, split })),
    buildLicensedMorphologyTrainingSet().map(({ form, root, pattern, split }) => ({ form, root, pattern, split })),
  );

  const grouped = splitExamplesByRoot([
    { id: 'one', root: 'كتب' },
    { id: 'two', root: 'كتب' },
    { id: 'three', root: 'علم' },
  ]);
  assert.equal(grouped[0]?.split, grouped[1]?.split);
});

test('licensed weights are normalized from form/vowel metadata and retain their source labels', () => {
  const getParadigm = (id: string) => {
    const paradigm = AR_CONJUGATION_PARADIGMS.find((item) => item.id === id);
    assert.ok(paradigm);
    return paradigm;
  };

  const expectedById = [
    { id: '002_143', label: 'فَعُلَ', sourceLabel: 'فعُل يفعُل', imperfectPattern: 'يَفْعُلُ' },
    { id: '003_143', label: 'فَعُلَ', sourceLabel: 'فعُل يفعُل', imperfectPattern: 'يَفْعُلُ' },
    { id: '004_212', label: 'فَاعَلَ', sourceLabel: 'فاعل' },
    { id: '005_260', label: 'اِفْتَعَلَ', sourceLabel: 'افتعل' },
  ];
  for (const expected of expectedById) {
    const result = getNormalizedPatternLabel(getParadigm(expected.id));
    assert.equal(result.label, expected.label);
    assert.equal(result.sourceLabel, expected.sourceLabel);
    assert.equal(result.imperfectPattern, expected.imperfectPattern);
    assert.equal(result.evidence, 'source-form-verified');
  }

  const paradigms = AR_CONJUGATION_PARADIGMS.filter((item) => item.recordType === 'lexical-paradigm');
  const evidenceCounts = paradigms.reduce<Record<string, number>>((counts, paradigm) => {
    const evidence = getNormalizedPatternLabel(paradigm).evidence;
    counts[evidence] = (counts[evidence] ?? 0) + 1;
    return counts;
  }, {});
  assert.equal(evidenceCounts['source-form-verified'], 416);
  assert.equal(evidenceCounts['source-label-only'], 66);
  assert.equal(evidenceCounts['source-form-mismatch'] ?? 0, 0);

  const imported = buildLicensedMorphologyTrainingSet().find((example) => example.datasetLabel.includes(' · 004_212 ·'));
  assert.ok(imported);
  assert.equal(imported.pattern, 'فَاعَلَ');
  assert.equal(imported.sourcePattern, 'فاعل');

  const oldSavedExample = normalizeLicensedTrainingExample({
    form: 'آخَذَ',
    root: 'أخذ',
    pattern: 'فاعل',
    split: 'train' as const,
    datasetId: AR_CONJUGATION_DATASET_ID,
    datasetLabel: 'Wael Tellat · ar-conjugation · CC BY 4.0 · 004_212 · ص 262',
  });
  assert.equal(oldSavedExample.pattern, 'فَاعَلَ');
  assert.equal(oldSavedExample.sourcePattern, 'فاعل');
  assert.equal(oldSavedExample.patternEvidence, 'source-form-verified');

  const oldFormIExample = normalizeLicensedTrainingExample({
    form: 'رَؤُفَ',
    root: 'رأف',
    pattern: 'فعُل يفعُل',
    split: 'test' as const,
    datasetId: AR_CONJUGATION_DATASET_ID,
    datasetLabel: 'Wael Tellat · ar-conjugation · CC BY 4.0 · 002_143 · ص 198',
  });
  assert.equal(oldFormIExample.pattern, 'فَعُلَ');
  assert.equal(oldFormIExample.imperfectPattern, 'يَفْعُلُ');

  const unsupported = getNormalizedPatternLabel(getParadigm('014_310'));
  assert.equal(unsupported.evidence, 'source-label-only');
  assert.equal(unsupported.label, unsupported.sourceLabel);

  const inconsistent = getNormalizedPatternLabel({ ...getParadigm('002_143'), wazn: 'فاعل' });
  assert.equal(inconsistent.evidence, 'source-form-mismatch');
  assert.equal(inconsistent.label, 'فاعل');
});

test('licensed inflection import adds sourced imperfect and imperative samples without root leakage', () => {
  const base = buildLicensedMorphologyTrainingSet();
  const expanded = buildLicensedConjugationTrainingSet();
  const exampleKey = (example: { form: string; root: string; pattern: string }) =>
    `${example.form}|${canonicalRootKey(example.root)}|${example.pattern}`;
  const baseKeys = new Set(base.map(exampleKey));
  const baseSplitByRoot = new Map(base.map((example) => [canonicalRootKey(example.root), example.split]));
  const expandedKeys = expanded.map(exampleKey);

  assert.equal(expanded.length, 968);
  assert.equal(new Set(expandedKeys).size, expanded.length);
  assert.equal(expanded.filter((example) => !baseKeys.has(exampleKey(example))).length, 955);
  assert.ok(expanded.every((example) => example.datasetVariant === 'selected-conjugations'));
  assert.ok(expanded.every((example) => example.datasetId === AR_CONJUGATION_DATASET_ID));
  assert.ok(expanded.every((example) => example.patternEvidence === 'source-form-verified' || example.patternEvidence === 'source-label-only'));
  assert.ok(expanded.every((example) => example.datasetLabel.includes('ind.3ms') || example.datasetLabel.includes('imp.2ms')));
  assert.ok(expanded.every((example) => !example.pattern.includes('يَفْ')));
  assert.ok(expanded.every((example) => baseSplitByRoot.get(canonicalRootKey(example.root)) === example.split));
  const trainRoots = new Set(expanded.filter((example) => example.split === 'train').map((example) => canonicalRootKey(example.root)));
  const testRoots = new Set(expanded.filter((example) => example.split === 'test').map((example) => canonicalRootKey(example.root)));
  assert.equal([...trainRoots].filter((root) => testRoots.has(root)).length, 0);
});

test('automatic relation extraction creates a sourced morphology graph from licensed fields', () => {
  const graph = extractLicensedMorphologyRelations();
  assert.equal(graph.rootCount, 387);
  assert.equal(graph.lemmaCount, 481);
  assert.equal(graph.patternCount, 19);
  assert.equal(graph.uniqueSurfaceCount, 15_801);
  assert.equal(graph.ambiguousSurfaceCount, 18);
  assert.equal(graph.rootLemmaRelations, 482);
  assert.equal(graph.lemmaPatternRelations, 482);
  assert.equal(graph.inflectionRelations, 15_942);
  assert.equal(graph.derivedFormRelations, 1_404);
  assert.equal(graph.totalRelations, 18_310);

  const rootRelation = graph.relations.find((relation) => relation.subject === 'رأف'
    && relation.object === 'رَؤُفَ' && relation.kind === 'root-to-lemma');
  assert.ok(rootRelation);
  assert.match(rootRelation.source, /002_143/);
  const patternRelation = graph.relations.find((relation) => relation.subject === 'رَؤُفَ'
    && relation.object === 'فَعُلَ' && relation.kind === 'lemma-to-past-pattern');
  assert.ok(patternRelation);
  assert.equal(patternRelation.predicate, 'وزن الماضي');
});

test('automatic experiment extracts, trains, and evaluates with a root-held-out split', () => {
  const experiment = runAutomaticMorphologyExperiment();
  assert.equal(experiment.examples, 1_436);
  assert.equal(experiment.trainingExamples, 1_161);
  assert.equal(experiment.testExamples, 275);
  assert.equal(experiment.trainingRoots, 310);
  assert.equal(experiment.testRoots, 77);
  assert.equal(experiment.patternClassifier.exampleCount, 1_161);
  assert.equal(experiment.patternEvaluation.total, 275);
  assert.equal(experiment.patternEvaluation.correct, 157);
  assert.equal(experiment.patternEvaluation.accuracyPercent, 57);
  assert.equal(experiment.patternEvaluation.macroF1Percent, 53);
  assert.equal(experiment.patternEvaluation.majorityBaselineCorrect, 51);
  assert.equal(experiment.patternEvaluation.majorityBaselineAccuracyPercent, 19);
  assert.equal(experiment.patternEvaluation.trainPatternCount, 19);
  assert.equal(experiment.patternEvaluation.testPatternCount, 18);
  assert.equal(experiment.patternEvaluation.unseenTestPatternCount, 0);
  assert.deepEqual(experiment.ruleEvaluation, {
    testRoots: 12,
    pastCorrect: 8,
    pastForms: 12,
    imperfectCorrect: 8,
    imperfectForms: 12,
  });
});

test('verified templates generate forms and reverse-match only their stated scope', () => {
  assert.equal(deriveWithPattern('كتب', 'bina-01', 'past'), 'كَتَبَ');
  assert.equal(deriveWithPattern('كتب', 'bina-01', 'imperfect'), 'يَكْتُبُ');
  assert.equal(deriveWithPattern('كتب', 'bina-15', 'past'), 'اِسْتَكْتَبَ');
  assert.equal(deriveWithPattern('قول', 'bina-01', 'past'), null);
  assert.equal(deriveWithPattern('كتب', 'bina-35', 'past'), null);

  const past = analyzeWithDerivationRules('كَتَبَ');
  assert.deepEqual(past.map((candidate) => candidate.ruleId), ['bina-01', 'bina-02', 'bina-03']);
  assert.ok(past.every((candidate) => candidate.root === 'كتب' && candidate.tense === 'past'));
  assert.ok(past.every((candidate) => candidate.source.includes('OpenArabee')));

  const imperfect = analyzeWithDerivationRules('يَكْتُبُ');
  assert.deepEqual(imperfect.map((candidate) => candidate.ruleId), ['bina-01', 'bina-05']);
  assert.ok(imperfect.every((candidate) => candidate.tense === 'imperfect'));
  assert.equal(analyzeWithDerivationRules('اِسْتَخْرَجَ').find((candidate) => candidate.ruleId === 'bina-15')?.root, 'خرج');
  assert.equal(analyzeWithDerivationRules('مَكْتَبَة').length, 0);
  assert.equal(analyzeWithDerivationRules('قَالَ').length, 0);
  assert.equal(analyzeWithDerivationRules('كَتَبَ!').length, 0);
});

test('fixed rule evaluation checks root-held-out candidates without consulting the lexicon index', () => {
  const evaluation = evaluateRulesOnHeldOutRoots();
  assert.deepEqual(evaluation, ROOT_HELDOUT_RULE_EVALUATION);
  assert.equal(evaluation.trainRootCount, 50);
  assert.equal(evaluation.testRootCount, 12);
  assert.equal(evaluation.testParadigmCount, 12);
  assert.equal(evaluation.past.forms, 12);
  assert.equal(evaluation.past.covered, 8);
  assert.equal(evaluation.past.rootCandidateCorrect, 8);
  assert.equal(evaluation.past.patternAndRootCandidateCorrect, 8);
  assert.equal(evaluation.imperfect.forms, 12);
  assert.equal(evaluation.imperfect.covered, 8);
  assert.equal(evaluation.imperfect.rootCandidateCorrect, 8);
  assert.equal(evaluation.imperfect.patternAndRootCandidateCorrect, 8);
  assert.ok(evaluation.note.includes('without lexicon lookup'));
});

test('licensed lexical lookup and deterministic rules return separate, sourced candidates', () => {
  const marked = lookupMorphology('كَتَبَ');
  assert.equal(marked.lexiconEvidence, 'dataset-marked');
  assert.equal(marked.lexiconCandidates[0]?.root, 'كتب');
  assert.equal(marked.lexiconCandidates[0]?.origin, 'dataset');
  assert.match(marked.lexiconCandidates[0]?.source ?? '', /ar-conjugation/);
  assert.ok(marked.ruleCandidates.length > 0);
  assert.ok(marked.ruleCandidates.every((candidate) => candidate.origin === 'deterministic-rule'));
  assert.ok(marked.ruleCandidates.every((candidate) => candidate.root === 'كتب'));

  const bare = lookupMorphology('كتب');
  assert.equal(bare.lexiconEvidence, 'dataset-unvocalized');
  assert.ok(bare.lexiconTotalCandidates > 1);
  assert.ok(bare.lexiconCandidates.every((candidate) => candidate.root === 'كتب'));
  assert.ok(bare.ruleCandidates.some((candidate) => candidate.ruleId === 'bina-08'));

  const editorialFallback = lookupMorphology('مَكْتَبَة');
  assert.equal(editorialFallback.lexiconEvidence, 'editorial-marked-example');
  assert.equal(editorialFallback.lexiconCandidates[0]?.origin, 'editorial-example');
  assert.equal(editorialFallback.ruleCandidates.length, 0);
});

test('phonetic bit table has eight slots and captures clear broad classes', () => {
  const meem = getFeatureBits('م');
  assert.equal(meem.length, 8);
  assert.equal(meem[2], true); // lip
  assert.equal(meem[4], true); // voiced
  assert.equal(meem[7], true); // nasal
  assert.equal(getFeatureBits('س')[5], true); // fricative
  assert.equal(getFeatureBits('ط')[3], true); // emphatic
});

test('text analysis exposes normalized text, marks, letters, and separate morphology candidates', () => {
  const result = analyzeText('كَتَبَ، مَكْتَبَة');
  assert.equal(result.normalizedText, 'كتب، مكتبة');
  assert.equal(result.words.length, 2);
  assert.equal(result.words[0]?.lexiconCandidates[0]?.root, 'كتب');
  assert.ok(result.words[0]?.ruleCandidates.length);
  assert.ok(result.diacriticCount > 0);
  assert.ok(result.letters.some((letter) => letter.char === 'ك'));
});

test('HDC uses a 1024-bit deterministic representation and identical roots match exactly', () => {
  const comparison = compareHdcRecords(
    { root: 'كتب', patternCode: 'fi3aal' },
    { root: 'كتب', patternCode: 'maf3ala' },
  );
  assert.equal(HDC_DIMENSION, 1024);
  assert.equal(comparison.dimension, 1024);
  assert.equal(comparison.rootSimilarity, 100);
  assert.equal(comparison.boundBits.length, 64);
  assert.ok(comparison.patternSimilarity >= 0 && comparison.patternSimilarity <= 100);
});

test('HDC distinguishes written Arabic vowel marks while leaving unmarked forms unknown', () => {
  const kataba = encodeFeatureSequence('كَتَبَ');
  const kutub = encodeFeatureSequence('كُتُب');
  const unmarked = encodeFeatureSequence('كتب');

  assert.equal(normalizeArabic('كَتَبَ'), normalizeArabic('كُتُب'));
  assert.equal(similarityPercent(kataba, encodeFeatureSequence('كَتَبَ')), 100);
  assert.ok(similarityPercent(kataba, kutub) < 100);
  assert.ok(similarityPercent(kataba, unmarked) < 100);

  const patternClassifier = trainHdcClassifier([
    { text: 'كَتَبَ', label: 'فَعَلَ' },
    { text: 'كُتُب', label: 'فُعُل' },
  ]);
  assert.equal(predictHdcClassifier(patternClassifier, 'كَتَبَ')?.label, 'فَعَلَ');
  assert.equal(predictHdcClassifier(patternClassifier, 'كُتُب')?.label, 'فُعُل');
});

test('HDC prototype classifier trains from labels and predicts on the same device', () => {
  const training = [
    { text: 'كَتَبَ', label: 'كتب' },
    { text: 'كَتَبَ', label: 'كتب' },
    { text: 'نَهْر', label: 'نهر' },
  ];
  const classifier = trainHdcClassifier(training);
  const prediction = predictHdcClassifier(classifier, 'كَتَبَ');
  const evaluation = evaluateHdcClassifier(classifier, training);

  assert.equal(classifier.dimension, 1024);
  assert.equal(classifier.exampleCount, 3);
  assert.equal(classifier.prototypes.length, 2);
  assert.equal(prediction?.label, 'كتب');
  assert.equal(prediction?.similarity, 100);
  assert.equal(evaluation.total, 3);
  assert.equal(evaluation.accuracyPercent, 100);
});

test('heritage generator trains only approved hypotheses from one source and scope', () => {
  const hypotheses = [
    { id: 'a-k-1', sourceId: 'book-a', letter: 'ك', scope: 'root-context' as const, position: 'any' as const, researcherInterpretation: 'fixture', semanticMotifs: ['motif-a', 'motif-b'], modelReady: true, createdAt: '' },
    { id: 'a-k-2', sourceId: 'book-a', letter: 'ك', scope: 'root-context' as const, position: 'any' as const, researcherInterpretation: 'fixture', semanticMotifs: ['motif-a'], modelReady: true, createdAt: '' },
    { id: 'a-t-1', sourceId: 'book-a', letter: 'ت', scope: 'root-context' as const, position: 'any' as const, researcherInterpretation: 'fixture', semanticMotifs: ['motif-c'], modelReady: true, createdAt: '' },
    { id: 'a-b-1', sourceId: 'book-a', letter: 'ب', scope: 'root-context' as const, position: 'any' as const, researcherInterpretation: 'fixture', semanticMotifs: ['motif-d'], modelReady: true, createdAt: '' },
    { id: 'b-k-1', sourceId: 'book-b', letter: 'ك', scope: 'root-context' as const, position: 'any' as const, researcherInterpretation: 'fixture', semanticMotifs: ['foreign-source'], modelReady: true, createdAt: '' },
    { id: 'a-th-1', sourceId: 'book-a', letter: 'ث', scope: 'root-context' as const, position: 'any' as const, researcherInterpretation: 'fixture', semanticMotifs: ['draft-only'], modelReady: false, createdAt: '' },
    { id: 'a-k-alone', sourceId: 'book-a', letter: 'ك', scope: 'independent-letter' as const, position: 'any' as const, researcherInterpretation: 'fixture', semanticMotifs: ['other-scope'], modelReady: true, createdAt: '' },
  ];

  const model = trainHeritageMeaningModel(hypotheses, 'book-a', 'root-context');
  assert.ok(model);
  assert.equal(model.hypothesisCount, 4);
  assert.equal(model.motifCount, 5);
  assert.deepEqual(model.hypothesisIds, ['a-b-1', 'a-k-1', 'a-k-2', 'a-t-1']);
  assert.equal(model.byLetter.some((entry) => entry.letter === 'ث'), false);
  assert.equal(model.byLetter.find((entry) => entry.letter === 'ك')?.positions.find((position) => position.position === 'any')?.options.find((option) => option.motif === 'motif-a')?.probability, 2 / 3);

  const generated = generateHeritageInterpretations(model, 'كتب');
  assert.deepEqual(generated.letters, ['ك', 'ت', 'ب']);
  assert.equal(generated.candidates.length, 2);
  assert.equal(generated.candidates[0]?.components[0]?.motif, 'motif-a');
  assert.ok((generated.candidates[0]?.modelScore ?? 0) > (generated.candidates[1]?.modelScore ?? 0));
  assert.equal(generated.candidates[0]?.components.length, 3);

  const incomplete = generateHeritageInterpretations(model, 'كتج');
  assert.deepEqual(incomplete.missing, [{ letter: 'ج', position: 'final' }]);
  assert.equal(incomplete.candidates.length, 0);
  assert.equal(trainHeritageMeaningModel(hypotheses, 'missing-book', 'root-context'), null);
  assert.deepEqual(extractArabicLetterSequence('أَبَ'), ['أ', 'ب']);
  assert.ok(heritageModelSignature(hypotheses, 'book-a', 'root-context').includes('a-k-1'));
});

test('heritage generator respects positional hypotheses and uses general rules only as fallback', () => {
  const model = trainHeritageMeaningModel([
    { id: 'k-any', sourceId: 'book', letter: 'ك', scope: 'root-context', position: 'any', researcherInterpretation: 'fixture', semanticMotifs: ['general'], modelReady: true, createdAt: '' },
    { id: 'k-initial', sourceId: 'book', letter: 'ك', scope: 'root-context', position: 'initial', researcherInterpretation: 'fixture', semanticMotifs: ['initial-specific'], modelReady: true, createdAt: '' },
    { id: 'b-any', sourceId: 'book', letter: 'ب', scope: 'root-context', position: 'any', researcherInterpretation: 'fixture', semanticMotifs: ['ba-general'], modelReady: true, createdAt: '' },
  ], 'book', 'root-context');
  assert.ok(model);

  const initial = generateHeritageInterpretations(model, 'كب');
  assert.equal(initial.candidates[0]?.components[0]?.motif, 'initial-specific');
  assert.equal(initial.candidates[0]?.components[0]?.positionType, 'initial');
  assert.equal(initial.candidates[0]?.components[1]?.motif, 'ba-general');
  assert.equal(initial.candidates[0]?.components[1]?.positionType, 'any');
});

test('heritage preflight reports exact, fallback, and missing coverage per letter occurrence', () => {
  const model = trainHeritageMeaningModel([
    { id: 'k-any', sourceId: 'book', letter: 'ك', scope: 'root-context', position: 'any', researcherInterpretation: 'fixture', semanticMotifs: ['general-k'], modelReady: true, createdAt: '' },
    { id: 'k-initial', sourceId: 'book', letter: 'ك', scope: 'root-context', position: 'initial', researcherInterpretation: 'fixture', semanticMotifs: ['initial-k'], modelReady: true, createdAt: '' },
    { id: 't-medial-1', sourceId: 'book', letter: 'ت', scope: 'root-context', position: 'medial', researcherInterpretation: 'fixture', semanticMotifs: ['medial-t'], modelReady: true, createdAt: '' },
    { id: 't-medial-2', sourceId: 'book', letter: 'ت', scope: 'root-context', position: 'medial', researcherInterpretation: 'fixture', semanticMotifs: ['medial-t', 'alt-t'], modelReady: true, createdAt: '' },
    { id: 'b-any', sourceId: 'book', letter: 'ب', scope: 'root-context', position: 'any', researcherInterpretation: 'fixture', semanticMotifs: ['general-b'], modelReady: true, createdAt: '' },
  ], 'book', 'root-context');
  assert.ok(model);

  const coverage = inspectHeritageCoverage(model, 'كتب');
  assert.deepEqual(coverage.positions.map(({ position, letter, requestedPosition, resolvedPosition, status }) => ({
    position, letter, requestedPosition, resolvedPosition, status,
  })), [
    { position: 1, letter: 'ك', requestedPosition: 'initial', resolvedPosition: 'initial', status: 'exact' },
    { position: 2, letter: 'ت', requestedPosition: 'medial', resolvedPosition: 'medial', status: 'exact' },
    { position: 3, letter: 'ب', requestedPosition: 'final', resolvedPosition: 'any', status: 'general-fallback' },
  ]);
  assert.deepEqual([coverage.exactCount, coverage.fallbackCount, coverage.missingCount, coverage.coveredCount], [2, 1, 0, 3]);
  assert.deepEqual(
    [coverage.positions[1]?.motifCount, coverage.positions[1]?.motifAssignmentCount, coverage.positions[1]?.hypothesisCount],
    [2, 3, 2],
  );
  assert.deepEqual(generateHeritageInterpretations(model, 'كتب').coverage, coverage);

  const repeated = inspectHeritageCoverage(model, 'كك');
  assert.equal(repeated.positions.length, 2);
  assert.deepEqual(repeated.positions.map((entry) => entry.status), ['exact', 'general-fallback']);
  assert.deepEqual(repeated.positions.map((entry) => entry.position), [1, 2]);

  const incomplete = inspectHeritageCoverage(model, 'جك');
  assert.equal(incomplete.positions[0]?.status, 'missing');
  assert.equal(incomplete.positions[0]?.requestedPosition, 'initial');
  assert.equal(incomplete.missingCount, 1);
});

test('relational annotations resolve exact source and participant spans without guessing repeated matches', () => {
  const excerpt = 'في النص: الفعل يتعلق بالاسم في نظم المعنى، لا بمعزل عن السياق.';
  const resolution = resolveRelationalSpans(excerpt, {
    quotation: 'الفعل يتعلق بالاسم في نظم المعنى',
    subject: 'الفعل',
    object: 'الاسم',
  });

  assert.equal(resolution.valid, true);
  if (resolution.valid) {
    assert.equal(excerpt.slice(resolution.quotationStart, resolution.quotationEnd), 'الفعل يتعلق بالاسم في نظم المعنى');
    assert.equal(excerpt.slice(resolution.subjectStart, resolution.subjectEnd), 'الفعل');
    assert.equal(excerpt.slice(resolution.objectStart, resolution.objectEnd), 'الاسم');
  }

  assert.deepEqual(resolveRelationalSpans('قال زيد، ثم قال زيد.', {
    quotation: 'قال زيد', subject: 'قال', object: 'زيد',
  }), { valid: false, field: 'quotation', issue: 'ambiguous' });
  assert.deepEqual(resolveRelationalSpans('ذكر الاسم مع الاسم.', {
    quotation: 'ذكر الاسم مع الاسم', subject: 'الاسم', object: 'مع الاسم',
  }), { valid: false, field: 'subject', issue: 'ambiguous' });
  assert.deepEqual(resolveRelationalSpans('في المصدر نص موثق.', {
    quotation: 'نص موثق', subject: 'غائب', object: 'موثق',
  }), { valid: false, field: 'subject', issue: 'missing' });
});

test('Poincare distance is finite, symmetric, and zero for an identical point', () => {
  const origin = { x: 0.1, y: -0.2 };
  const other = { x: -0.3, y: 0.25 };
  assert.equal(poincareDistance(origin, origin), 0);
  assert.equal(poincareDistance(origin, other), poincareDistance(other, origin));
  assert.ok(Number.isFinite(comparePoincareForms(
    { root: 'كتب', patternCode: 'fi3aal' },
    { root: 'كتب', patternCode: 'maf3ala' },
  )));
});
