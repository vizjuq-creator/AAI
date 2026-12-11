import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArabicText,
  AppShell,
  Badge,
  Card,
  HorizontalScroll,
  MetricCard,
  PrimaryButton,
  SectionHeading,
  SmallAction,
} from '../components/Shared';
import {
  MORPH_SAMPLES,
  evaluateHdcClassifier,
  formatArabicNumber,
  predictHdcClassifier,
  trainHdcClassifier,
  type HdcClassifier,
} from '../core/arabicLab';
import { useResearchNotebook, type MorphologyTrainingExample, type TrainingSplit } from '../context/ResearchNotebookContext';
import {
  AR_CONJUGATION_DATASET_ID,
  AR_CONJUGATION_DATASET_LABEL,
  buildLicensedConjugationTrainingSet,
  buildLicensedMorphologyTrainingSet,
  canonicalRootKey,
  splitExamplesByRoot,
} from '../core/morphology';
import {
  runAutomaticMorphologyExperiment,
  type AutomaticMorphologyExperiment,
} from '../core/morphologyExperiment';
import { colors } from '../theme';

type TrainedMorphologyModel = { root: HdcClassifier; pattern: HdcClassifier };

function ModelPrediction({ title, prediction }: { title: string; prediction: ReturnType<typeof predictHdcClassifier> }) {
  if (!prediction) return null;
  return (
    <View style={styles.predictionBox}>
      <View style={styles.predictionMain}>
        <Text style={styles.predictionLabel}>{title}</Text>
        <ArabicText style={styles.predictionValue}>{prediction.label}</ArabicText>
      </View>
      <View style={styles.predictionScores}>
        <Text style={styles.predictionScore}>{formatArabicNumber(prediction.similarity)}٪ تشابه</Text>
        {prediction.runnerUp ? <Text style={styles.runnerUp}>التالي: {prediction.runnerUp.label} · {formatArabicNumber(prediction.runnerUp.similarity)}٪</Text> : <Text style={styles.runnerUp}>فئة واحدة في النموذج</Text>}
        {prediction.runnerUp ? <Text style={styles.marginText}>الهامش: {formatArabicNumber(prediction.margin)} نقطة — ليس احتمالاً معايراً</Text> : <Text style={styles.marginText}>لا يوجد هامش مقارنة؛ فئة واحدة فقط</Text>}
      </View>
    </View>
  );
}

function TrainingExampleRow({
  example,
  onDelete,
  onToggleSplit,
}: {
  example: MorphologyTrainingExample;
  onDelete: () => void;
  onToggleSplit: () => void;
}) {
  return (
    <View style={styles.exampleRow}>
      <View style={styles.exampleMain}>
        <View style={styles.exampleTop}>
          <ArabicText style={styles.exampleForm}>{example.form}</ArabicText>
          <Badge tone={example.split === 'train' ? 'green' : 'gold'}>{example.split === 'train' ? 'تدريب' : 'اختبار'}</Badge>
        </View>
        <Text style={styles.exampleLabels}>الجذر: {example.root}</Text>
        <Text style={styles.patternValue}>وزن الماضي: {example.pattern}</Text>
        {example.imperfectPattern ? <Text style={styles.exampleImperfectPattern}>صيغة المضارع المرجعية (منفصلة عن الوزن): {example.imperfectPattern}</Text> : null}
        {example.patternEvidence === 'source-form-verified' ? (
          <Text style={styles.patternVerified}>قالب مشكول موحّد آلياً من نوع الصيغة وحركات المصدر</Text>
        ) : example.patternEvidence === 'source-form-mismatch' ? (
          <Text style={styles.patternWarning}>تعارض بين تسمية الوزن وبيانات الصيغة؛ أُبقيت تسمية المصدر بلا تعديل.</Text>
        ) : example.patternEvidence === 'source-label-only' ? (
          <Text style={styles.patternSourceOnly}>وزن المصدر محفوظ كما ورد؛ لا تتوفر قاعدة تحويل موثوقة لهذه الصيغة.</Text>
        ) : null}
        {example.sourcePattern && example.sourcePattern !== example.pattern ? (
          <Text style={styles.exampleSourcePattern}>وسم المصدر الأصلي (قد يجمع الماضي والمضارع): {example.sourcePattern}</Text>
        ) : null}
        {example.datasetLabel || example.heritageSourceLabel ? <Text style={styles.exampleSource}>المصدر: {example.datasetLabel ?? example.heritageSourceLabel}</Text> : null}
      </View>
      <View style={styles.exampleActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={example.split === 'train' ? `نقل كل أمثلة الجذر ${example.root} إلى الاختبار` : `نقل كل أمثلة الجذر ${example.root} إلى التدريب`}
          onPress={onToggleSplit}
          style={styles.toggleSplitAction}
        >
          <Text style={styles.toggleSplitText}>{example.split === 'train' ? 'الجذر → اختبار' : 'الجذر → تدريب'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="حذف المثال" onPress={onDelete} style={styles.deleteExample}>
          <Text style={styles.deleteExampleText}>×</Text>
        </Pressable>
      </View>
    </View>
  );
}

function EvaluationCard({ title, total, accuracy, emptyNote }: {
  title: string;
  total: number;
  accuracy: number | null;
  emptyNote?: string;
}) {
  return (
    <View style={styles.evaluationCell}>
      <Text style={styles.evaluationLabel}>{title}</Text>
      <Text style={styles.evaluationValue}>{accuracy === null ? '—' : `${formatArabicNumber(accuracy)}٪`}</Text>
      <Text style={styles.evaluationCaption}>{total ? `${formatArabicNumber(total)} عينة اختبار` : emptyNote ?? 'لا توجد عينات اختبار'}</Text>
    </View>
  );
}

function trainingExampleKey(example: Pick<MorphologyTrainingExample, 'form' | 'root' | 'pattern'>): string {
  return `${example.form}|${canonicalRootKey(example.root)}|${example.pattern}`;
}

export default function TrainerScreen() {
  const {
    ready,
    storageError,
    sources,
    trainingExamples,
    modelTrainedAt,
    addTrainingExamples,
    deleteTrainingExample,
    updateTrainingRootSplit,
    setTrainingExampleSplits,
    markModelTrained,
  } = useResearchNotebook();

  const [form, setForm] = useState('');
  const [root, setRoot] = useState('');
  const [pattern, setPattern] = useState('');
  const [split, setSplit] = useState<TrainingSplit>('train');
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [inferenceInput, setInferenceInput] = useState('مَكْتَبَة');
  const [error, setError] = useState('');
  const [training, setTraining] = useState(false);
  const [automaticRunning, setAutomaticRunning] = useState(false);
  const [automaticError, setAutomaticError] = useState('');
  const [automaticExperiment, setAutomaticExperiment] = useState<AutomaticMorphologyExperiment | null>(null);
  const licensedTrainingSet = useMemo(() => buildLicensedMorphologyTrainingSet(), []);
  const selectedConjugationSet = useMemo(() => buildLicensedConjugationTrainingSet(), []);
  const existingLicensedKeys = useMemo(() => new Set(trainingExamples
    .filter((example) => example.datasetId === AR_CONJUGATION_DATASET_ID)
    .map(trainingExampleKey)), [trainingExamples]);
  const importedLicensedCount = licensedTrainingSet.filter((example) => existingLicensedKeys.has(trainingExampleKey(example))).length;
  const importedConjugationCount = trainingExamples.filter((example) => example.datasetId === AR_CONJUGATION_DATASET_ID
    && example.datasetVariant === 'selected-conjugations').length;
  const missingLicensedCount = licensedTrainingSet.filter((example) => !existingLicensedKeys.has(trainingExampleKey(example))).length;
  const missingConjugationCount = selectedConjugationSet.filter((example) => !existingLicensedKeys.has(trainingExampleKey(example))).length;

  const trainExamples = useMemo(() => trainingExamples.filter((example) => example.split === 'train'), [trainingExamples]);
  const testExamples = useMemo(() => trainingExamples.filter((example) => example.split === 'test'), [trainingExamples]);
  const model = useMemo<TrainedMorphologyModel | null>(() => {
    if (!modelTrainedAt || trainExamples.length === 0) return null;
    return {
      root: trainHdcClassifier(trainExamples.map((example) => ({ text: example.form, label: example.root }))),
      pattern: trainHdcClassifier(trainExamples.map((example) => ({ text: example.form, label: example.pattern }))),
    };
  }, [modelTrainedAt, trainExamples]);

  const rootPrediction = model ? predictHdcClassifier(model.root, inferenceInput) : null;
  const activePatternClassifier = model?.pattern ?? automaticExperiment?.patternClassifier ?? null;
  const patternPrediction = activePatternClassifier ? predictHdcClassifier(activePatternClassifier, inferenceInput) : null;
  const trainRootKeys = useMemo(() => new Set(trainExamples.map((example) => canonicalRootKey(example.root)).filter(Boolean)), [trainExamples]);
  const seenRootTestExamples = useMemo(() => testExamples.filter((example) => trainRootKeys.has(canonicalRootKey(example.root))), [testExamples, trainRootKeys]);
  const rootEvaluation = model ? evaluateHdcClassifier(
    model.root,
    seenRootTestExamples.map((example) => ({ text: example.form, label: example.root })),
  ) : null;
  const patternEvaluation = model ? evaluateHdcClassifier(
    model.pattern,
    testExamples.map((example) => ({ text: example.form, label: example.pattern })),
  ) : null;
  const rootClassCount = new Set(trainExamples.map((example) => canonicalRootKey(example.root)).filter(Boolean)).size;
  const testRootCount = new Set(testExamples.map((example) => canonicalRootKey(example.root)).filter(Boolean)).size;
  const patternClassCount = new Set(trainExamples.map((example) => example.pattern.trim()).filter(Boolean)).size;
  const rootOverlapCount = useMemo(() => {
    const splitsByRoot = new Map<string, Set<TrainingSplit>>();
    for (const example of trainingExamples) {
      const rootKey = canonicalRootKey(example.root);
      if (!rootKey) continue;
      const splits = splitsByRoot.get(rootKey) ?? new Set<TrainingSplit>();
      splits.add(example.split);
      splitsByRoot.set(rootKey, splits);
    }
    return Array.from(splitsByRoot.values()).filter((splits) => splits.size > 1).length;
  }, [trainingExamples]);
  const selectedSource = sources.find((source) => source.id === sourceId);
  const selectedSourceLabel = selectedSource
    ? [selectedSource.book, selectedSource.author, selectedSource.location].filter(Boolean).join(' · ')
    : undefined;

  const importLicensedDataset = () => {
    if (!ready) return;
    const additions = licensedTrainingSet.filter((example) => !existingLicensedKeys.has(trainingExampleKey(example)));
    if (additions.length > 0) addTrainingExamples(additions);
  };

  const importSelectedConjugations = () => {
    if (!ready) return;
    const additions = selectedConjugationSet.filter((example) => !existingLicensedKeys.has(trainingExampleKey(example)));
    if (additions.length > 0) addTrainingExamples(additions);
  };

  const runAutomaticExperiment = () => {
    if (!ready || automaticRunning) return;
    setAutomaticRunning(true);
    setAutomaticError('');
    setTimeout(() => {
      try {
        setAutomaticExperiment(runAutomaticMorphologyExperiment());
      } catch {
        setAutomaticError('تعذر تشغيل التجربة المحلية. أعد تحميل الصفحة ثم حاول مجدداً.');
      } finally {
        setAutomaticRunning(false);
      }
    }, 40);
  };

  const reassignRootHoldoutSplit = () => {
    const grouped = splitExamplesByRoot(trainingExamples);
    setTrainingExampleSplits(grouped.map((example, index) => ({
      id: trainingExamples[index]?.id ?? '',
      split: example.split,
    })).filter((assignment) => assignment.id));
  };

  const addExample = () => {
    if (!ready) return;
    if (!form.trim() || !root.trim() || !pattern.trim()) {
      setError('أدخل الصيغة والجذر والوزن قبل إضافة المثال.');
      return;
    }
    if (!/[\u0621-\u064A\u0671\u06CC]/u.test(form.trim())) {
      setError('اكتب الصيغة بحروف عربية حتى تُحوّل إلى سمات صوتية.');
      return;
    }
    addTrainingExamples([{
      form: form.trim(),
      root: root.trim(),
      pattern: pattern.trim(),
      split,
      heritageSourceId: selectedSource?.id,
      heritageSourceLabel: selectedSourceLabel,
    }]);
    setForm('');
    setRoot('');
    setPattern('');
    setError('');
  };

  const loadDemoExamples = () => {
    if (!ready) return;
    const existing = new Set(trainingExamples.map((example) => `${example.form}|${example.root}|${example.pattern}`));
    const demo = MORPH_SAMPLES
      .filter((sample) => !existing.has(`${sample.form}|${sample.root}|${sample.pattern}`))
      .map((sample) => ({
        form: sample.form,
        root: sample.root,
        pattern: sample.pattern,
        split: 'train' as const,
        heritageSourceLabel: 'أمثلة تعليمية مضمّنة — غير موسومة من مصدر خارجي',
      }));
    if (demo.length) addTrainingExamples(demo);
  };

  const runTraining = () => {
    if (!ready || trainExamples.length < 2) {
      setError('أضف مثالين تدريبيين على الأقل قبل التدريب.');
      return;
    }
    setTraining(true);
    setError('');
    setTimeout(() => {
      markModelTrained(new Date().toISOString());
      setTraining(false);
    }, 40);
  };

  const removeExample = (example: MorphologyTrainingExample) => {
    const remove = () => deleteTrainingExample(example.id);
    if (Platform.OS === 'web') {
      if (window.confirm('حذف هذا المثال من مجموعة التدريب؟')) remove();
    } else {
      Alert.alert('حذف المثال', 'سيُعاد ضبط النموذج المدرّب عند حذف المثال.', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'حذف', style: 'destructive', onPress: remove },
      ]);
    }
  };

  const toggleExampleSplit = (example: MorphologyTrainingExample) => {
    updateTrainingRootSplit(example.root, example.split === 'train' ? 'test' : 'train');
  };

  return (
    <AppShell active="trainer">
      <View style={styles.pageHeading}>
        <Badge tone="green">تدريب على الجهاز · HDC</Badge>
        <Text style={styles.pageTitle}>درّب نموذجاً صغيراً واختبره.</Text>
        <Text style={styles.pageCopy}>ابدأ بالتجربة الآلية المضمّنة: يستخرج التطبيق علاقات الصرف، ويدرّب مصنف الوزن، ويقيسه على جذور محجوبة. إدخال الأمثلة يدوياً مسار اختياري فقط.</Text>
      </View>

      <View style={styles.modelCallout}>
        <View style={styles.modelMark}><Text style={styles.modelMarkText}>01</Text></View>
        <View style={styles.modelCalloutCopy}>
          <Text style={styles.modelCalloutTitle}>ما الذي يُدرَّب هنا؟</Text>
          <Text style={styles.modelCalloutText}>في التجربة الآلية يتعلم HDC قالب وزن الماضي من المجموعة المرخّصة، مستخدماً السمات النطقية التقريبية والتشكيل المكتوب عند وجوده؛ والكتابة غير المشكولة لا تُعامل كسكون. يختار أقرب نموذج أولي بمسافة Hamming. ليس نموذجاً توليدياً ولا دليلاً على تفسير المعنى.</Text>
        </View>
      </View>

      {storageError ? <Text style={styles.storageError}>تعذّر التخزين المحلي؛ صدّر بيانات الدفتر قبل إغلاق التطبيق.</Text> : null}
      <Text style={styles.bodyNote}>الأرقام التالية تخص دفتر الأمثلة الاختياري فقط؛ البطاقة الآلية أدناه تستخرج بيانات المصدر وتدرب وتقيس دون نسخ يدوي إلى الدفتر.</Text>

      <View style={styles.metricsRow}>
        <MetricCard label="أمثلة تدريب" value={formatArabicNumber(trainExamples.length)} note={`${formatArabicNumber(rootClassCount)} جذور · ${formatArabicNumber(patternClassCount)} أوزان`} accent={colors.teal} />
        <MetricCard label="أمثلة اختبار" value={formatArabicNumber(testExamples.length)} note={`${formatArabicNumber(testRootCount)} جذور محجوبة`} accent={colors.gold} />
      </View>
      {rootOverlapCount > 0 ? <Text style={styles.overlapWarning}>تنبيه: {formatArabicNumber(rootOverlapCount)} جذراً تظهر في التدريب والاختبار. أعد التقسيم بالجذر قبل اعتماد النتيجة.</Text> : null}

      <Card style={styles.automaticCard}>
        <SectionHeading eyebrow="خط أنابيب صرفي · محلي بالكامل" title="استخرج العلاقات، درّب، وقِس تلقائياً" trailing={<Badge tone="green">دون إدخال يدوي</Badge>} />
        <Text style={styles.bodyNote}>يقرأ التطبيق الجداول المرخّصة المضمّنة، ويبني علاقات الجذر ← اللمّة ← وزن الماضي ← التصريفات، ثم يدرّب مصنف HDC للوزن على جذور التدريب ويختبره على جذور محجوبة. لا يحتاج هذا المسار إلى كتابة أمثلة أو البحث عن تفسير؛ لا يستنتج معاني دلالية من النص، بل يستخرج العلاقات الصرفية المصرّح بها في المصدر.</Text>
        <PrimaryButton
          label={automaticRunning ? 'جارٍ استخراج العلاقات والتدريب والتقييم…' : automaticExperiment ? 'أعد تشغيل التجربة الموثّقة' : 'شغّل التجربة الكاملة الآن'}
          onPress={runAutomaticExperiment}
          disabled={!ready || automaticRunning}
          trailing={automaticRunning ? '…' : '⚙'}
        />
        {automaticRunning ? <View style={styles.trainingProgress}><ActivityIndicator color={colors.teal} /><Text style={styles.bodyNote}>استخراج الرسم، تقسيم الجذور، بناء نماذج HDC، وحساب المقاييس…</Text></View> : null}
        {automaticError ? <Text style={styles.errorText}>{automaticError}</Text> : null}
        {automaticExperiment ? (
          <View style={styles.automaticResults}>
            <SectionHeading eyebrow="الرسم المستخرج من الحقول الموثّقة" title="علاقات صرفية جاهزة" />
            <View style={styles.autoMetricsRow}>
              <MetricCard label="علاقات" value={formatArabicNumber(automaticExperiment.graph.totalRelations)} note="كلها مرتبطة بسجل/صفحة" accent={colors.teal} />
              <MetricCard label="جذور" value={formatArabicNumber(automaticExperiment.graph.rootCount)} note={`${formatArabicNumber(automaticExperiment.graph.lemmaCount)} لمّة`} accent={colors.gold} />
              <MetricCard label="سطوح فريدة" value={formatArabicNumber(automaticExperiment.graph.uniqueSurfaceCount)} note={`${formatArabicNumber(automaticExperiment.graph.patternCount)} فئة وزن`} accent={colors.violet} />
            </View>
            <View style={styles.relationCounts}>
              <Text style={styles.relationCountsText}>جذر–لمّة: {formatArabicNumber(automaticExperiment.graph.rootLemmaRelations)} · لمّة–وزن ماضٍ: {formatArabicNumber(automaticExperiment.graph.lemmaPatternRelations)} · تصريفات: {formatArabicNumber(automaticExperiment.graph.inflectionRelations)} · مشتقات اسمية: {formatArabicNumber(automaticExperiment.graph.derivedFormRelations)}</Text>
              <Text style={styles.relationCountsText}>رسوم سطحية مرتبطة بأكثر من جذر: {formatArabicNumber(automaticExperiment.graph.ambiguousSurfaceCount)} — تُحفظ كالتباس ولا تُحسم آلياً.</Text>
            </View>
            <View style={styles.autoRelationList}>
              {automaticExperiment.graph.relations.filter((relation) => relation.kind === 'root-to-lemma' || relation.kind === 'lemma-to-past-pattern').slice(0, 4).map((relation) => (
                <View key={relation.id} style={styles.autoRelationRow}>
                  <Text style={styles.autoRelationText}>{relation.subject} — {relation.predicate} → {relation.object}</Text>
                  <Text style={styles.autoRelationSource}>{relation.source}</Text>
                </View>
              ))}
            </View>

            <SectionHeading eyebrow="تدريب واختبار بحسب الجذر" title="قياس قابل لإعادة الإنتاج" />
            <Text style={styles.bodyNote}>{formatArabicNumber(automaticExperiment.trainingExamples)} مثال تدريب من {formatArabicNumber(automaticExperiment.trainingRoots)} جذراً؛ {formatArabicNumber(automaticExperiment.testExamples)} مثال اختبار من {formatArabicNumber(automaticExperiment.testRoots)} جذراً محجوباً. البذرة ثابتة: {automaticExperiment.seed}.</Text>
            <View style={styles.autoMetricsRow}>
              <MetricCard label="دقة وزن HDC" value={automaticExperiment.patternEvaluation.accuracyPercent === null ? '—' : `${formatArabicNumber(automaticExperiment.patternEvaluation.accuracyPercent)}٪`} note={`${formatArabicNumber(automaticExperiment.patternEvaluation.correct)}/${formatArabicNumber(automaticExperiment.patternEvaluation.total)} عينة`} accent={colors.teal} />
              <MetricCard label="Macro-F1" value={automaticExperiment.patternEvaluation.macroF1Percent === null ? '—' : `${formatArabicNumber(automaticExperiment.patternEvaluation.macroF1Percent)}٪`} note={`${formatArabicNumber(automaticExperiment.patternEvaluation.testPatternCount)} أوزان في الاختبار`} accent={colors.violet} />
              <MetricCard label="خط أساس الأكثر شيوعاً" value={automaticExperiment.patternEvaluation.majorityBaselineAccuracyPercent === null ? '—' : `${formatArabicNumber(automaticExperiment.patternEvaluation.majorityBaselineAccuracyPercent)}٪`} note={`${formatArabicNumber(automaticExperiment.patternEvaluation.majorityBaselineCorrect)}/${formatArabicNumber(automaticExperiment.patternEvaluation.total)} عينة`} accent={colors.gold} />
            </View>
            <View style={styles.autoMetricsRow}>
              <MetricCard label="استدعاء القاعدة · ماضٍ" value={`${formatArabicNumber(automaticExperiment.ruleEvaluation.pastCorrect)}/${formatArabicNumber(automaticExperiment.ruleEvaluation.pastForms)}`} note="جذر + وزن ضمن المرشحين" accent={colors.coral} />
              <MetricCard label="استدعاء القاعدة · مضارع" value={`${formatArabicNumber(automaticExperiment.ruleEvaluation.imperfectCorrect)}/${formatArabicNumber(automaticExperiment.ruleEvaluation.imperfectForms)}`} note="جذر + وزن ضمن المرشحين" accent={colors.coral} />
            </View>
            <Text style={styles.evaluationHint}>لا ندرّب مصنف HDC مغلقاً للجذر على أنه مستخرج للجذور الجديدة؛ ففئات التدريب لا تتضمن أسماء جذور الاختبار. يقيس هذا المسار استخراج الجذر باستدعاء مرشحات القواعد على شريحة مستقلة صغيرة. هذه نتائج صرفية من حقول المصدر، وليست تفسيراً دلالياً أو محللاً شاملاً.</Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <SectionHeading eyebrow="مجموعة خارجية مرخّصة" title="استورد بيانات تصريف الأفعال" trailing={<Badge tone="green">CC BY 4.0</Badge>} />
        <Text style={styles.bodyNote}>ar-conjugation: ٤٩٥ نموذجاً (٤٨٢ نموذجاً معجمياً و١٣ قالباً مجرداً مستبعداً من المطابقة والتدريب)، و٣٨٧ جذراً معجمياً. بعد هذا الاستبعاد يضم الفهرس ١٧٬٣٤٦ مدخلاً سطحياً تشمل التصريفات والأسماء المشتقة؛ ويستورد الزر أدناه مثالاً واحداً لكل نموذج مع الجذر والوزن، ولا يدرّب HDC تلقائياً.</Text>
        <Text style={styles.bodyNote}>يُحجز ٢٠٪ من الجذور ببذرة ثابتة؛ كل صيغ الجذر الواحد تبقى في القسم نفسه. إذا وجدت أمثلة سابقة للجذر، يحترم الاستيراد تقسيم الجذر الموجود ويمكنك إعادة التقسيم أدناه.</Text>
        <PrimaryButton
          label={missingLicensedCount === 0
            ? `مجموعة اللمم محمّلة · ${formatArabicNumber(importedLicensedCount)} مثالاً`
            : `استورد ${formatArabicNumber(missingLicensedCount)} لمّة مرخّصة`}
          onPress={importLicensedDataset}
          disabled={!ready || missingLicensedCount === 0}
          trailing={missingLicensedCount === 0 ? '✓' : '↓'}
        />
        <PrimaryButton
          label={missingConjugationCount === 0
            ? `صيغ المضارع والأمر محمّلة · ${formatArabicNumber(importedConjugationCount)} مثالاً`
            : `أضف ${formatArabicNumber(missingConjugationCount)} صيغة موسومة إضافية`}
          onPress={importSelectedConjugations}
          disabled={!ready || missingConjugationCount === 0}
          trailing={missingConjugationCount === 0 ? '✓' : '＋'}
        />
        <Text style={styles.bodyNote}>المجموعة الإضافية تأخذ المضارع للغائب المفرد المذكر والأمر للمخاطب المفرد المذكر من كل جدول، بحد أقصى ٩٦٨ صيغة قبل حذف التكرار مع مجموعة اللمم. تُستبعد الأسماء المشتقة حتى لا تُوسم بوزن فعل.</Text>
        <Text style={styles.datasetAttribution}>النسبة: {AR_CONJUGATION_DATASET_LABEL}؛ اعتماداً على معجم أنطوان الدحداح، الطبعة السادسة (٢٠٠٧). تفاصيل المصدر والتعديلات في docs/MORPHOLOGY_DATA_AR.md.</Text>
        <Text style={styles.bodyNote}>وزن التدريب هنا هو قالب الماضي فقط، مشكولاً ومشتقاً من رمز الصيغة (ومن حركات المصدر في الباب الأول). يُعرض المضارع في سطر مستقل ولا يدخل في وسم الوزن؛ مثلاً «رَؤُفَ»: وزن الماضي «فَعُلَ»، ومضارعه المرجعي «يَفْعُلُ». «آخَذَ» وزن ماضيه «فَاعَلَ»، و«اِدَّعَمَ» «اِفْتَعَلَ» مع احتمال الإدغام في صورة السطح. تبقى تسمية المصدر الأصلية محفوظة للمراجعة. عند التعارض لا يُعاد كتابة الوسم، وتبقى الرباعية والصيغ النادرة كما وردت.</Text>
      </Card>

      <Card>
        <SectionHeading eyebrow="بيانات موسومة" title="أضف مثالاً تدريبياً" trailing={<Badge tone={split === 'train' ? 'green' : 'gold'}>{split === 'train' ? 'تدريب' : 'اختبار'}</Badge>} />
        <View style={styles.formField}>
          <Text style={styles.formLabel}>الصيغة السطحية</Text>
          <TextInput value={form} onChangeText={setForm} placeholder="مثال: مَكْتَبَة" placeholderTextColor="#89938C" style={styles.input} textAlign="right" maxLength={80} />
        </View>
        <View style={styles.formRow}>
          <View style={styles.halfField}>
            <Text style={styles.formLabel}>الجذر</Text>
            <TextInput value={root} onChangeText={setRoot} placeholder="مثال: كتب" placeholderTextColor="#89938C" style={styles.input} textAlign="right" maxLength={32} />
          </View>
          <View style={styles.halfField}>
            <Text style={styles.formLabel}>الوزن</Text>
            <TextInput value={pattern} onChangeText={setPattern} placeholder="مثال: مَفْعَلَة" placeholderTextColor="#89938C" style={styles.input} textAlign="right" maxLength={48} />
          </View>
        </View>
        <View style={styles.splitRow}>
          <Text style={styles.formLabel}>تقسيم العينة</Text>
          <View style={styles.splitOptions}>
            {(['train', 'test'] as const).map((option) => {
              const selected = split === option;
              return (
                <Pressable key={option} onPress={() => setSplit(option)} style={[styles.splitChip, selected && styles.splitChipSelected]}>
                  <Text style={[styles.splitText, selected && styles.splitTextSelected]}>{option === 'train' ? 'تدريب' : 'اختبار محجوز'}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        {sources.length > 0 ? (
          <View style={styles.sourceSelector}>
            <Text style={styles.formLabel}>المصدر (اختياري)</Text>
            <HorizontalScroll>
              <Pressable onPress={() => setSourceId(null)} style={[styles.sourceChip, sourceId === null && styles.sourceChipSelected]}>
                <Text style={[styles.sourceChipText, sourceId === null && styles.sourceChipTextSelected]}>دون مصدر</Text>
              </Pressable>
              {sources.map((source) => {
                const selected = source.id === sourceId;
                return (
                  <Pressable key={source.id} onPress={() => setSourceId(source.id)} style={[styles.sourceChip, selected && styles.sourceChipSelected]}>
                    <Text numberOfLines={1} style={[styles.sourceChipText, selected && styles.sourceChipTextSelected]}>{source.book} · {source.author}</Text>
                  </Pressable>
                );
              })}
            </HorizontalScroll>
          </View>
        ) : null}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
        <PrimaryButton label="أضف المثال إلى البيانات" onPress={addExample} disabled={!ready} trailing="＋" />
        <View style={styles.formFootnote}>
          <SmallAction label="حمّل أمثلة توضيحية" onPress={loadDemoExamples} />
          <Text style={styles.footnoteText}>الأمثلة المضمّنة للتشغيل فقط وليست بيانات موثقة أو اختباراً علمياً.</Text>
        </View>
      </Card>

      <Card>
        <SectionHeading eyebrow="مصنف محلي بمتجهات ثنائية" title="تدريب الجذر والوزن" trailing={modelTrainedAt ? <Badge tone="green">مدرّب</Badge> : <Badge tone="gold">غير مدرّب</Badge>} />
        <Text style={styles.bodyNote}>يُدرَّب مصنّفان منفصلان على الحقل الصوتي نفسه: واحد للجذر وآخر للوزن. إذا أضفت أو حذفت مثالاً، يصبح النموذج قديماً ويجب إعادة التدريب.</Text>
        <PrimaryButton
          label={training ? 'جارٍ بناء النماذج الأولية…' : modelTrainedAt ? 'أعد تدريب النموذج على البيانات الحالية' : 'درّب النموذج على هذا الجهاز'}
          onPress={runTraining}
          disabled={!ready || training || trainExamples.length < 2}
          trailing={training ? '…' : '⚙'}
        />
        {modelTrainedAt ? <Text style={styles.trainedAt}>آخر تدريب: {new Date(modelTrainedAt).toLocaleString('ar')}</Text> : null}
        {training ? <View style={styles.trainingProgress}><ActivityIndicator color={colors.teal} /><Text style={styles.bodyNote}>تجميع المتجهات الثنائية وتصويت الفئات…</Text></View> : null}
        {model ? (
          <View style={styles.evaluationPanel}>
            <Text style={styles.evaluationTitle}>الاختبار المحجوز — لا تُحسب أمثلة التدريب هنا</Text>
            <View style={styles.evaluationRow}>
              <EvaluationCard
                title={seenRootTestExamples.length ? 'دقة الجذر · فئات معروفة' : 'الجذر · فئات محجوبة'}
                total={rootEvaluation?.total ?? 0}
                accuracy={rootEvaluation?.accuracyPercent ?? null}
                emptyNote="مصنف HDC مغلق؛ لا يقيس اسماً لم يظهر في التدريب"
              />
              <EvaluationCard title="دقة الوزن HDC" total={patternEvaluation?.total ?? 0} accuracy={patternEvaluation?.accuracyPercent ?? null} />
            </View>
            {!testExamples.length ? (
              <Text style={styles.evaluationHint}>عيّن بعض الجذور إلى «اختبار محجوز». زر كل مثال ينقل الجذر كاملاً لتجنّب تسربه بين القسمين.</Text>
            ) : rootOverlapCount > 0 ? (
              <View style={styles.splitRepair}>
                <Text style={styles.evaluationHint}>التقسيم الحالي يحتوي جذوراً مشتركة بين التدريب والاختبار.</Text>
                <SmallAction label="أعد تقسيم المجموعة بحسب الجذر · ٨٠/٢٠" onPress={reassignRootHoldoutSplit} />
              </View>
            ) : (
              <Text style={styles.evaluationHint}>لا يوجد تداخل جذري في المجموعة الحالية؛ دقة HDC على جذر غائب تظل دقة مصنف مغلق الفئات لا قدرة على ابتكار اسم الجذر.</Text>
            )}
          </View>
        ) : null}
      </Card>

      <Card>
        <SectionHeading eyebrow="استدلال محلي" title="جرّب صيغة جديدة" trailing={activePatternClassifier ? <Badge tone="green">HDC مفعّل</Badge> : <Badge tone="neutral">شغّل التدريب الآلي</Badge>} />
        <TextInput value={inferenceInput} onChangeText={setInferenceInput} placeholder="أدخل كلمة عربية" placeholderTextColor="#89938C" style={styles.input} textAlign="right" maxLength={80} />
        {activePatternClassifier ? (
          <View style={styles.predictions}>
            {model ? <ModelPrediction title="الجذر المتوقع · فئات التدريب فقط" prediction={rootPrediction} /> : <Text style={styles.bodyNote}>لم يدرّب المسار الآلي مصنف جذر مغلقاً؛ استخدم نتائج الفهرس والقواعد المستقلة لاستخراج الجذر.</Text>}
            <ModelPrediction title="الوزن المتوقع · قالب الماضي" prediction={patternPrediction} />
          </View>
        ) : (
          <Text style={styles.bodyNote}>شغّل «التجربة الكاملة» أعلاه لتدريب HDC على البيانات المضمّنة واستخدامه هنا، دون إدخال أمثلة يدوياً.</Text>
        )}
      </Card>

      <Card>
        <SectionHeading eyebrow="مجموعة البيانات المحلية" title={`الأمثلة (${formatArabicNumber(trainingExamples.length)})`} trailing={<Badge tone="dark">{`${formatArabicNumber(trainExamples.length)} تدريب / ${formatArabicNumber(testExamples.length)} اختبار`}</Badge>} />
        {trainingExamples.length ? trainingExamples.slice(0, 20).map((example) => (
          <TrainingExampleRow
            key={example.id}
            example={example}
            onDelete={() => removeExample(example)}
            onToggleSplit={() => toggleExampleSplit(example)}
          />
        )) : (
          <Text style={styles.bodyNote}>لا توجد أمثلة بعد. استورد المجموعة المرخّصة أعلاه، أو أضف أمثلة يدوياً من مصدر موثّق.</Text>
        )}
        {trainingExamples.length > 20 ? <Text style={styles.bodyNote}>تُعرض أول ٢٠ عينة. بقية البيانات محفوظة في الدفتر.</Text> : null}
        <Text style={styles.bodyNote}>تُحفظ البيانات وحالة التدريب محلياً، وتُعاد بنية النماذج الأولية من الأمثلة عند فتح المدرّب. صدّر مجموعة التدريب مع دفتر البحث من تبويب «الدفتر».</Text>
      </Card>

      <View style={styles.limitCallout}>
        <Text style={styles.limitTitle}>نطاق النموذج الحالي</Text>
        <Text style={styles.limitText}>يمكن الآن استيراد ٤٨٢ نموذجاً معجمياً مرخّصاً وتقسيمه بحسب الجذر، إلى جانب فهرس صرفي وقواعد وزن حتمية منفصلة. هذا مصنّف HDC مغلق الفئات؛ لا يتنبأ باسم جذر غاب عن تدريبه، ولا يثبت التفوق على المحللات أو المحوّلات. لا تدمج نتيجته مع مطابقة الفهرس أو مرشّحات القواعد.</Text>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  pageHeading: { gap: 7, alignItems: 'flex-start', paddingHorizontal: 2 },
  pageTitle: { color: colors.ink, fontSize: 27, lineHeight: 36, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  pageCopy: { color: colors.muted, fontSize: 12, lineHeight: 20, maxWidth: 650, textAlign: 'right', writingDirection: 'rtl' },
  modelCallout: { backgroundColor: colors.forest, borderRadius: 20, padding: 16, flexDirection: 'row-reverse', gap: 11, alignItems: 'flex-start' },
  modelMark: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  modelMarkText: { color: colors.forest, fontWeight: '900', fontSize: 11 },
  modelCalloutCopy: { flex: 1, gap: 4 },
  modelCalloutTitle: { color: colors.white, fontWeight: '900', fontSize: 12, textAlign: 'right' },
  modelCalloutText: { color: '#C7D9CF', fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  storageError: { color: colors.coral, fontSize: 10, textAlign: 'right', fontWeight: '700' },
  metricsRow: { flexDirection: 'row-reverse', gap: 8 },
  automaticCard: { borderColor: '#BFD8C8', borderWidth: 1.5 },
  automaticResults: { gap: 10, paddingTop: 7, borderTopWidth: 1, borderColor: colors.line },
  autoMetricsRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  relationCounts: { backgroundColor: colors.surfaceSoft, borderRadius: 12, padding: 11, gap: 5 },
  relationCountsText: { color: colors.muted, fontSize: 9, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  autoRelationList: { borderTopWidth: 1, borderColor: colors.line },
  autoRelationRow: { paddingVertical: 8, gap: 3, borderBottomWidth: 1, borderColor: '#EDF0EA' },
  autoRelationText: { color: colors.ink, fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl', fontWeight: '800' },
  autoRelationSource: { color: colors.teal, fontSize: 7, lineHeight: 12, textAlign: 'right', writingDirection: 'rtl' },
  formField: { gap: 6 },
  formRow: { flexDirection: 'row-reverse', gap: 9 },
  halfField: { flex: 1, gap: 6, minWidth: 0 },
  formLabel: { color: colors.muted, fontSize: 10, fontWeight: '700', textAlign: 'right' },
  input: { minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FAFBF7', paddingHorizontal: 11, paddingVertical: 9, color: colors.ink, fontSize: 12, writingDirection: 'rtl' },
  splitRow: { gap: 7 },
  splitOptions: { flexDirection: 'row-reverse', gap: 7 },
  splitChip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surfaceSoft },
  splitChipSelected: { backgroundColor: colors.forest, borderColor: colors.forest },
  splitText: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  splitTextSelected: { color: colors.mint },
  sourceSelector: { gap: 6 },
  sourceChip: { maxWidth: 210, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper, paddingHorizontal: 10, paddingVertical: 7 },
  sourceChipSelected: { borderColor: colors.forest, backgroundColor: colors.forest },
  sourceChipText: { color: colors.ink, fontSize: 9, fontWeight: '700' },
  sourceChipTextSelected: { color: colors.mint },
  errorText: { color: colors.coral, fontSize: 10, textAlign: 'right', fontWeight: '700' },
  formFootnote: { flexDirection: 'row-reverse', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  footnoteText: { color: colors.muted, fontSize: 9, lineHeight: 15, flex: 1, textAlign: 'right', writingDirection: 'rtl' },
  bodyNote: { color: colors.muted, fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  datasetAttribution: { color: colors.teal, fontSize: 8, lineHeight: 14, textAlign: 'right', writingDirection: 'rtl' },
  overlapWarning: { color: colors.coral, fontSize: 10, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl', fontWeight: '700' },
  trainedAt: { color: colors.teal, fontSize: 9, textAlign: 'right' },
  trainingProgress: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  evaluationPanel: { backgroundColor: '#F7F8F3', borderRadius: 15, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 9 },
  evaluationTitle: { color: colors.ink, fontSize: 10, fontWeight: '800', textAlign: 'right' },
  evaluationRow: { flexDirection: 'row-reverse', gap: 8 },
  evaluationCell: { flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 10, gap: 3 },
  evaluationLabel: { color: colors.muted, fontSize: 9, textAlign: 'right' },
  evaluationValue: { color: colors.forest, fontSize: 18, fontWeight: '900', textAlign: 'right' },
  evaluationCaption: { color: colors.muted, fontSize: 8, textAlign: 'right' },
  evaluationHint: { color: colors.gold, fontSize: 9, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  splitRepair: { alignItems: 'flex-end', gap: 6 },
  predictions: { gap: 8 },
  predictionBox: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 14, backgroundColor: colors.mintSoft, padding: 12 },
  predictionMain: { gap: 3, alignItems: 'flex-start' },
  predictionLabel: { color: colors.muted, fontSize: 8, fontWeight: '700' },
  predictionValue: { color: colors.forest, fontSize: 17, fontWeight: '900' },
  predictionScores: { gap: 2, alignItems: 'flex-end' },
  predictionScore: { color: colors.teal, fontSize: 10, fontWeight: '900' },
  runnerUp: { color: colors.muted, fontSize: 8, textAlign: 'right' },
  marginText: { color: colors.muted, fontSize: 8, textAlign: 'right' },
  exampleRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, paddingVertical: 9, borderTopWidth: 1, borderColor: '#EDF0EA' },
  exampleMain: { flex: 1, gap: 3 },
  exampleTop: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  exampleForm: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  exampleLabels: { color: colors.muted, fontSize: 9, textAlign: 'right', writingDirection: 'rtl' },
  patternValue: { color: colors.ink, fontSize: 13, lineHeight: 21, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  exampleImperfectPattern: { color: colors.muted, fontSize: 9, lineHeight: 14, textAlign: 'right', writingDirection: 'rtl' },
  patternVerified: { color: colors.teal, fontSize: 8, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
  patternWarning: { color: colors.coral, fontSize: 8, lineHeight: 13, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  patternSourceOnly: { color: colors.gold, fontSize: 8, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
  exampleSourcePattern: { color: colors.muted, fontSize: 9, lineHeight: 14, textAlign: 'right', writingDirection: 'rtl' },
  exampleSource: { color: colors.teal, fontSize: 8, textAlign: 'right', writingDirection: 'rtl' },
  exampleActions: { alignItems: 'center', gap: 5 },
  toggleSplitAction: { minHeight: 28, justifyContent: 'center', borderRadius: 9, backgroundColor: colors.surfaceSoft, paddingHorizontal: 8 },
  toggleSplitText: { color: colors.muted, fontSize: 8, fontWeight: '700' },
  deleteExample: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.coralSoft },
  deleteExampleText: { color: colors.coral, fontSize: 18, lineHeight: 20, fontWeight: '700' },
  limitCallout: { backgroundColor: colors.goldSoft, borderRadius: 17, borderWidth: 1, borderColor: '#E9D8B8', padding: 14, gap: 4 },
  limitTitle: { color: '#5F4827', fontSize: 11, fontWeight: '900', textAlign: 'right' },
  limitText: { color: '#6C5837', fontSize: 9, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
});
