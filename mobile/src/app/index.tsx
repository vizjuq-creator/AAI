import React from 'react';
import {
  Linking,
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
  Eyebrow,
  Label,
  MetricCard,
  PrimaryButton,
  SectionHeading,
  TraitPill,
} from '../components/Shared';
import { useLab } from '../context/LabContext';
import { FEATURE_LABELS, formatArabicNumber, type WordAnalysis } from '../core/arabicLab';
import { ARABIC_WORDNET_SOURCE, partOfSpeechArabic } from '../core/arabicWordNet';
import { colors, radii } from '../theme';

const QUICK_EXAMPLES = ['كَتَبَ', 'كِتَاب', 'مَكْتَبَة', 'مَكْتُوب'];

function semanticMatchLabel(matchType: string): string {
  switch (matchType) {
    case 'exact-vocalized': return 'مطابقة مع التشكيل المتاح';
    case 'diacritics-fallback': return 'تجاهل التشكيل عند المطابقة';
    case 'unvocalized': return 'رسم غير مشكول؛ قد يلتبس';
    default: return 'لا تطابق في الفهرس';
  }
}

function evidenceLabel(evidence: WordAnalysis['lexiconEvidence']): string {
  switch (evidence) {
    case 'dataset-marked': return 'مطابقة مشكولة في البيانات المرخّصة';
    case 'dataset-unvocalized': return 'مطابقة رسم غير مشكول في البيانات';
    case 'dataset-bare-fallback': return 'تطابق بعد تجاهل التشكيل';
    case 'editorial-marked-example': return 'مثال تحريري مشكول';
    case 'editorial-bare-example': return 'مثال تحريري غير مشكول';
    default: return 'لا مدخل معجمياً مطابقاً';
  }
}

function evidenceTone(evidence: WordAnalysis['lexiconEvidence']): 'green' | 'gold' | 'neutral' {
  if (evidence.startsWith('dataset-')) return 'green';
  if (evidence.startsWith('editorial-')) return 'gold';
  return 'neutral';
}

export default function AnalyzeScreen() {
  const { text, setText, analysis, semanticLookups, semanticStatus, enableSemanticLookup, runAnalysis } = useLab();

  React.useEffect(() => {
    enableSemanticLookup();
  }, []);

  return (
    <AppShell active="analyze">
      <View style={styles.hero}>
        <View style={styles.heroOrb} />
        <View style={styles.heroTop}>
          <Badge tone="dark">ورشة ٠١ · البنية</Badge>
          <View style={styles.heroStatus}>
            <View style={styles.heroStatusDot} />
            <Text style={styles.heroStatusText}>يعمل دون اتصال</Text>
          </View>
        </View>
        <Eyebrow light>من الحرف إلى الفرضية</Eyebrow>
        <Text style={styles.heroTitle}>اختبر العربية،{ '\n' }ولا تفترض النتيجة.</Text>
        <Text style={styles.heroCopy}>
          قارن بين مطابقة فهرس صرفي مرخّص، وقواعد وزن حتمية محدودة، ثم افحص تمثيلاً ثنائياً تجريبياً منفصلاً.
        </Text>
        <View style={styles.heroFacts}>
          <View style={styles.heroFact}>
            <Text style={styles.heroFactValue}>٠٨</Text>
            <Text style={styles.heroFactLabel}>سمات تقريبية</Text>
          </View>
          <View style={styles.heroFactDivider} />
          <View style={styles.heroFact}>
            <Text style={styles.heroFactValue}>١٠٢٤</Text>
            <Text style={styles.heroFactLabel}>بت للتجربة</Text>
          </View>
          <View style={styles.heroFactDivider} />
          <View style={styles.heroFact}>
            <Text style={styles.heroFactValue}>محلي</Text>
            <Text style={styles.heroFactLabel}>لا إرسال للنص</Text>
          </View>
        </View>
      </View>

      <Card style={styles.inputCard}>
        <View style={styles.inputHeading}>
          <View style={styles.inputHeadingCopy}>
            <Eyebrow>ابدأ بعينة قصيرة</Eyebrow>
            <Text style={styles.cardTitle}>مساحة التحليل</Text>
          </View>
          <View style={styles.stepCircle}>
            <Text style={styles.stepCircleText}>١</Text>
          </View>
        </View>
        <Label>أدخل كلمة أو جملة عربية</Label>
        <TextInput
          accessibilityLabel="النص العربي المراد تحليله"
          value={text}
          onChangeText={setText}
          multiline
          textAlign="right"
          textAlignVertical="top"
          placeholder="مثال: كَتَبَ، كِتَاب، مَكْتَبَة"
          placeholderTextColor="#89938C"
          style={styles.textInput}
          autoCorrect={false}
          spellCheck={false}
          maxLength={1200}
        />
        <View style={styles.quickExamples}>
          {QUICK_EXAMPLES.map((example) => (
            <Pressable
              key={example}
              accessibilityRole="button"
              onPress={() => setText(example)}
              style={({ pressed }) => [styles.quickChip, pressed && styles.quickChipPressed]}
            >
              <ArabicText style={styles.quickChipText}>{example}</ArabicText>
            </Pressable>
          ))}
        </View>
        <PrimaryButton label="حلّل النص محلياً" onPress={runAnalysis} disabled={!text.trim()} />
        <Text style={styles.microcopy}>المعالجة محلية: فهرس أفعال موسّع، وقواعد قالبية ذات حدود معلنة؛ لا يوجد محلّل صرف عربي شامل.</Text>
      </Card>

      <View style={styles.resultHeader}>
        <View style={styles.resultHeaderCopy}>
          <Eyebrow>نتيجة قابلة للفحص</Eyebrow>
          <Text style={styles.sectionTitle}>لقطة من التجربة</Text>
        </View>
        <Badge tone="gold">نموذج أولي</Badge>
      </View>

      <View style={styles.metricsRow}>
        <MetricCard label="كلمات" value={formatArabicNumber(analysis.words.length)} note="بعد فصل الوقف" accent={colors.teal} />
        <MetricCard label="حروف مميزة" value={formatArabicNumber(analysis.letters.length)} note="بعد إزالة التشكيل" accent={colors.coral} />
        <MetricCard label="علامات تشكيل" value={formatArabicNumber(analysis.diacriticCount)} note="رُصدت في الإدخال" accent={colors.gold} />
      </View>

      <Card>
        <SectionHeading eyebrow="شفافية المعالجة" title="قبل / بعد التطبيع" trailing={<Badge tone="green">قابل للتدقيق</Badge>} />
        <View style={styles.normalizationBox}>
          <Text style={styles.normalizationLabel}>بعد إزالة التشكيل وطيّ بعض أشكال الألف</Text>
          <ArabicText style={styles.normalizedText}>{analysis.normalizedText || '—'}</ArabicText>
        </View>
        <Text style={styles.noteText}>يظل النص الأصلي محفوظاً في حقل الإدخال. التطبيع هنا لأغراض المطابقة التجريبية فقط وقد يدمج فروقاً إملائية مهمّة.</Text>
      </Card>

      <Card>
        <SectionHeading eyebrow="استرجاع معجمي ≠ قاعدة حتمية" title="مرشّحات الجذر والوزن" trailing={<Badge tone="dark">١٨ قالباً</Badge>} />
        <View style={styles.wordList}>
          {analysis.words.length === 0 ? (
            <Text style={styles.noteText}>أدخل نصاً عربياً ثم شغّل التحليل.</Text>
          ) : analysis.words.map((word, index) => (
            <View key={`${word.raw}-${index}`} style={[styles.wordRow, index > 0 && styles.wordRowBorder]}>
              <View style={styles.wordMain}>
                <ArabicText style={styles.wordRaw}>{word.raw}</ArabicText>
                <Text style={styles.wordNormalized}>الموحّد: {word.normalized}</Text>
              </View>
              <View style={styles.wordDetails}>
                <View style={styles.methodGroup}>
                  <View style={styles.methodHeading}>
                    <Text style={styles.methodLabel}>١ · الفهرس الصرفي</Text>
                    <Badge tone={evidenceTone(word.lexiconEvidence)}>{evidenceLabel(word.lexiconEvidence)}</Badge>
                  </View>
                  {word.lexiconCandidates.length > 0 ? word.lexiconCandidates.map((candidate, candidateIndex) => (
                    <View key={`lexicon-${candidate.patternCode}-${candidateIndex}`} style={styles.candidateRecord}>
                      <View style={styles.candidateLine}>
                        <View style={styles.candidateChip}>
                          <Text style={styles.candidateLabel}>الجذر</Text>
                          <ArabicText style={styles.candidateValue}>{candidate.root}</ArabicText>
                        </View>
                        <View style={styles.candidateChip}>
                          <Text style={styles.candidateLabel}>الوزن/الفئة</Text>
                          <ArabicText style={styles.candidateValue}>{candidate.pattern}</ArabicText>
                        </View>
                      </View>
                      <Text style={styles.candidateMeta}>{candidate.label}</Text>
                      <Text style={styles.candidateSource}>{candidate.source}</Text>
                    </View>
                  )) : <Text style={styles.unmatchedText}>لا توجد مطابقة في قاعدة البيانات أو أمثلة هذا التطبيق.</Text>}
                  {word.lexiconTotalCandidates > word.lexiconCandidates.length ? (
                    <Text style={styles.candidateMeta}>عُرضت {formatArabicNumber(word.lexiconCandidates.length)} من {formatArabicNumber(word.lexiconTotalCandidates)} مرشحاً.</Text>
                  ) : null}
                </View>

                <View style={styles.methodGroup}>
                  <View style={styles.methodHeading}>
                    <Text style={styles.methodLabel}>٢ · تحليل بقواعد الوزن</Text>
                    <Badge tone={word.ruleCandidates.length ? 'green' : 'neutral'}>OpenArabee · bina-01–18</Badge>
                  </View>
                  {word.ruleCandidates.length > 0 ? word.ruleCandidates.map((candidate, candidateIndex) => (
                    <View key={`rule-${candidate.patternCode}-${candidate.tense}-${candidateIndex}`} style={styles.candidateRecord}>
                      <View style={styles.candidateLine}>
                        <View style={styles.candidateChip}>
                          <Text style={styles.candidateLabel}>الجذر المرشح</Text>
                          <ArabicText style={styles.candidateValue}>{candidate.root}</ArabicText>
                        </View>
                        <View style={styles.candidateChip}>
                          <Text style={styles.candidateLabel}>القالب</Text>
                          <ArabicText style={styles.candidateValue}>{candidate.pattern}</ArabicText>
                        </View>
                      </View>
                      <Text style={styles.candidateMeta}>{candidate.label} · {candidate.evidence[0]}</Text>
                      <Text style={styles.candidateSource}>{candidate.source}</Text>
                    </View>
                  )) : <Text style={styles.unmatchedText}>لا يطابق هذا الرسم قالباً مدعوماً في النطاق الحالي؛ امتناع القاعدة ليس حكماً على الكلمة.</Text>}
                </View>
              </View>
              {(word.lexiconCandidates.length > 1 || word.ruleCandidates.length > 1) ? (
                <Text style={styles.ambiguityNote}>هذه قوائم مرشّحات مستقلة؛ تعددها لا يحسم التحليل الصحيح.</Text>
              ) : null}
            </View>
          ))}
        </View>
        <Text style={styles.noteText}>الفهرس يضم ٤٨٢ نموذجاً معجمياً و١٧٬٣٤٦ مدخلاً سطحياً (١٥٬٨٠١ رسماً فريداً) من ar-conjugation (CC BY 4.0). القواعد الحتمية تستخرج القوالب الثلاثية لـ١٨ وزناً موثقاً في bina؛ لا تعالج هنا الجذور المعتلة أو المهموزة أو المضعّفة، ولا الرباعي أو اللواصق. نواتج HDC منفصلة في تبويب التدريب.</Text>
      </Card>

      <Card style={styles.semanticCard}>
        <SectionHeading
          eyebrow="شاهد مستقل للمعنى · معجم مرخّص"
          title="الحسّ المعجمي"
          trailing={<Badge tone="violet">Arabic WordNet 4.1</Badge>}
        />
        <Text style={styles.noteText}>
          نبحث عن لَمّة اللفظ في المعجم ونعرض حسوسه الممكنة وعلاقاتها؛ لا يستنتج هذا الفهرس أيَّ حسّ يناسب الجملة ولا يرتّب المرشّحات.
        </Text>
        {semanticStatus === 'idle' ? (
          <View style={styles.semanticStatusBox}>
            <Text style={styles.semanticStatusText}>تظهر الشواهد الدلالية عند فتح شاشة التحليل أو تشغيلها؛ ولا يبدأ الفهرس في بقية الشاشات.</Text>
          </View>
        ) : null}
        {semanticStatus === 'loading' ? (
          <View style={styles.semanticStatusBox}>
            <Text style={styles.semanticStatusText}>جارٍ تحميل الشواهد المعجمية المضمّنة محلياً… لا يُرسل النص إلى خدمة خارجية.</Text>
          </View>
        ) : null}
        {semanticStatus === 'error' ? (
          <View style={styles.semanticStatusBox}>
            <Text style={styles.semanticStatusText}>تعذّر تحميل فهرس المعجم المحلي. بقي تحليل الصرف والقواعد منفصلاً عنه.</Text>
          </View>
        ) : null}
        {semanticStatus === 'ready' ? (
          <View style={styles.wordList}>
            {analysis.words.length === 0 ? (
              <Text style={styles.noteText}>أدخل نصاً عربياً ثم شغّل التحليل لعرض الشواهد الدلالية.</Text>
            ) : analysis.words.map((word, wordIndex) => {
              const lookup = semanticLookups[wordIndex];
              return (
                <View key={`semantic-${word.raw}-${wordIndex}`} style={[styles.semanticWordRow, wordIndex > 0 && styles.wordRowBorder]}>
                  <View style={styles.semanticWordHeading}>
                    <ArabicText style={styles.wordRaw}>{word.raw}</ArabicText>
                    {lookup ? <Badge tone={lookup.senses.length ? 'green' : 'neutral'}>{semanticMatchLabel(lookup.matchType)}</Badge> : null}
                  </View>
                  {!lookup || lookup.senses.length === 0 ? (
                    <Text style={styles.unmatchedText}>لا عُثر على مدخل مطابق في Arabic WordNet 4.1؛ عدم المطابقة لا ينفي معنى الكلمة.</Text>
                  ) : (
                    <>
                      {lookup.senses.map((sense, senseIndex) => (
                        <View key={sense.id} style={styles.semanticSense}>
                          <View style={styles.semanticSenseHeading}>
                            <Badge tone="neutral">{partOfSpeechArabic(sense.partOfSpeech)}</Badge>
                            <Text style={styles.semanticSenseNumber}>حسّ {formatArabicNumber(senseIndex + 1)}</Text>
                            <Text style={styles.semanticSourceId}>{sense.id}</Text>
                          </View>
                          {sense.definitions.map((definition, definitionIndex) => (
                            <ArabicText key={`${sense.id}-definition-${definitionIndex}`} style={styles.semanticDefinition}>
                              {definition}
                            </ArabicText>
                          ))}
                          {sense.lemmas.length > 0 ? (
                            <Text style={styles.semanticLemmaText}>ألفاظ تشارك هذا الحسّ: {sense.lemmas.join('، ')}</Text>
                          ) : null}
                          {sense.examples.length > 0 ? (
                            <View style={styles.semanticExamples}>
                              {sense.examples.slice(0, 2).map((example, exampleIndex) => (
                                <ArabicText key={`${sense.id}-example-${exampleIndex}`} style={styles.semanticExample}>
                                  «{example}»
                                </ArabicText>
                              ))}
                            </View>
                          ) : null}
                          {sense.relatedSenses.length > 0 ? (
                            <View style={styles.semanticRelations}>
                              <Text style={styles.semanticRelationHeading}>روابط في شبكة المعجم ({formatArabicNumber(sense.relationCount)}):</Text>
                              {sense.relatedSenses.slice(0, 4).map((related) => (
                                <View key={`${sense.id}-${related.relationType}-${related.synsetId}`} style={styles.semanticRelationRow}>
                                  <Text style={styles.semanticRelationLabel}>{related.relationLabel}</Text>
                                  <ArabicText style={styles.semanticRelatedTerm}>
                                    {related.lemmas.slice(0, 3).join('، ') || related.definition || related.synsetId}
                                  </ArabicText>
                                  {related.lemmas.length > 0 && related.definition ? (
                                    <ArabicText style={styles.semanticRelatedDefinition}>{related.definition}</ArabicText>
                                  ) : null}
                                </View>
                              ))}
                            </View>
                          ) : sense.relationCount > 0 ? (
                            <Text style={styles.semanticRelationHeading}>في هذا الحسّ {formatArabicNumber(sense.relationCount)} علاقة دلالية؛ لم تُعرض أهدافها المختصرة.</Text>
                          ) : null}
                        </View>
                      ))}
                      {lookup.totalSenses > lookup.senses.length ? (
                        <Text style={styles.candidateMeta}>عُرضت {formatArabicNumber(lookup.senses.length)} من {formatArabicNumber(lookup.totalSenses)} حسّاً مرشحاً؛ القائمة غير مرتّبة بحسب الاحتمال.</Text>
                      ) : null}
                      {lookup.matchType === 'exact-vocalized' && lookup.bareSpellingSenses > lookup.totalSenses ? (
                        <Text style={styles.candidateMeta}>طابق التشكيل المعروض {formatArabicNumber(lookup.totalSenses)} من {formatArabicNumber(lookup.bareSpellingSenses)} حسّاً للّفظ غير المشكول.</Text>
                      ) : null}
                    </>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}
        <View style={styles.semanticAttribution}>
          <Text style={styles.semanticDisclaimer}>
            تنبيه جودة: يذكر المصدر أن التعريفات العربية مولّدة بمساعدة Gemini وClaude، ولا يوثّق مراجعة عربية مستقلة لكل مدخل؛ لذا فهذا شاهد آلي مساعد لا تأكيد نهائي لتفسير سياقي أو تراثي.
          </Text>
          <Text style={styles.semanticCredit}>
            النسبة: Salah Abdo · Open English WordNet · Princeton WordNet 3.0 · CC BY 4.0 · الإصدار {ARABIC_WORDNET_SOURCE.release}
          </Text>
          <View style={styles.semanticLinks}>
            <Pressable
              accessibilityRole="link"
              onPress={() => { void Linking.openURL(ARABIC_WORDNET_SOURCE.releaseUrl).catch(() => undefined); }}
              style={styles.semanticLinkButton}
            >
              <Text style={styles.semanticLinkText}>الإصدار والترخيص والنسبة</Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              onPress={() => { void Linking.openURL(ARABIC_WORDNET_SOURCE.doi).catch(() => undefined); }}
              style={styles.semanticLinkButton}
            >
              <Text style={styles.semanticLinkText}>DOI · Zenodo</Text>
            </Pressable>
            <Pressable
              accessibilityRole="link"
              onPress={() => { void Linking.openURL(ARABIC_WORDNET_SOURCE.licenseUrl).catch(() => undefined); }}
              style={styles.semanticLinkButton}
            >
              <Text style={styles.semanticLinkText}>نص CC BY 4.0</Text>
            </Pressable>
          </View>
          <Text style={styles.semanticCredit}>هذه نسخة مفهرسة للمطابقة؛ لا نحرر التعريفات، ونحفظ حتى ٣ أمثلة لكل حسّ. تفاصيل التغييرات والبصمات في ATTRIBUTION.md وmanifest.json.</Text>
        </View>
      </Card>

      <Card>
        <SectionHeading eyebrow="الركيزة ٠١ · جدول يدوي" title="المصفوفة الصواتية المصغّرة" trailing={<Badge tone="dark">٨ بت</Badge>} />
        <Text style={styles.noteText}>ترميز تقريبي لسمات نطقية واسعة، لا لسمات معنوية. قد يعتمد وصف بعض الحروف على السياق واللهجة.</Text>
        <View style={styles.bitOrderBox}>
          <Text style={styles.bitOrderLabel}>ترتيب البتات من اليسار</Text>
          <View style={styles.traitWrap}>
            {FEATURE_LABELS.map((label, index) => <TraitPill key={label} tone={index === 3 ? 'gold' : index === 7 ? 'coral' : 'neutral'}>{`${index + 1} · ${label}`}</TraitPill>)}
          </View>
        </View>
        <View style={styles.letterTable}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.tableLetter]}>الحرف</Text>
            <Text style={[styles.tableHeaderText, styles.tableFeatures]}>السمات المفعّلة</Text>
            <Text style={[styles.tableHeaderText, styles.tableBits]}>البتات</Text>
          </View>
          {analysis.letters.slice(0, 12).map((letter) => {
            const activeTraits = FEATURE_LABELS.filter((_, index) => letter.bits[index]);
            return (
              <View key={letter.char} style={styles.tableRow}>
                <View style={styles.letterCell}>
                  <ArabicText style={styles.letterGlyph}>{letter.char}</ArabicText>
                  {letter.count > 1 ? <Text style={styles.letterCount}>×{formatArabicNumber(letter.count)}</Text> : null}
                </View>
                <View style={styles.activeFeatures}>
                  {activeTraits.length ? activeTraits.map((trait) => <TraitPill key={trait} tone="green">{trait}</TraitPill>) : <Text style={styles.unclassified}>غير ممثّل في هذه السمات</Text>}
                </View>
                <Text style={styles.bitString}>{letter.bits.map((bit) => (bit ? '1' : '0')).join('')}</Text>
              </View>
            );
          })}
          {analysis.letters.length > 12 ? <Text style={styles.tableRemainder}>تظهر أول ١٢ حرفاً مختلفاً فقط.</Text> : null}
        </View>
      </Card>

      <View style={styles.bottomCallout}>
        <Text style={styles.calloutMark}>↗</Text>
        <View style={styles.calloutCopy}>
          <Text style={styles.calloutTitle}>الخطوة التالية: قارن تمثيلين</Text>
          <Text style={styles.calloutText}>في تبويب المقارنة، افحص ما تحفظه عملية XOR وما لا تحفظه.</Text>
        </View>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.forest, borderRadius: 28, padding: 21, overflow: 'hidden', gap: 12 },
  heroOrb: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: colors.forestMid, top: -95, left: -55, opacity: 0.8 },
  heroTop: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  heroStatus: { flexDirection: 'row-reverse', alignItems: 'center', gap: 6 },
  heroStatusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.mint },
  heroStatusText: { color: '#D1E1D7', fontSize: 10, fontWeight: '600' },
  heroTitle: { color: colors.white, fontSize: 31, lineHeight: 42, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  heroCopy: { color: '#D0DFD6', fontSize: 13, lineHeight: 22, textAlign: 'right', writingDirection: 'rtl', maxWidth: 520 },
  heroFacts: { marginTop: 5, borderTopWidth: 1, borderTopColor: '#31564A', paddingTop: 13, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  heroFact: { flex: 1, alignItems: 'center', gap: 2 },
  heroFactValue: { color: colors.mint, fontSize: 17, fontWeight: '800' },
  heroFactLabel: { color: '#C1D4C8', fontSize: 9, textAlign: 'center' },
  heroFactDivider: { width: 1, height: 30, backgroundColor: '#31564A' },
  inputCard: { gap: 12 },
  inputHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  inputHeadingCopy: { gap: 3, alignItems: 'flex-start' },
  cardTitle: { color: colors.ink, fontSize: 20, fontWeight: '800', textAlign: 'right' },
  stepCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.mintSoft, alignItems: 'center', justifyContent: 'center' },
  stepCircleText: { color: colors.forest, fontWeight: '800', fontSize: 14 },
  textInput: { minHeight: 110, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: '#FAFBF7', paddingHorizontal: 14, paddingVertical: 12, color: colors.ink, fontSize: 17, lineHeight: 28, writingDirection: 'rtl' },
  quickExamples: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  quickChip: { borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.surface },
  quickChipPressed: { backgroundColor: colors.mintSoft, borderColor: '#B6CF78' },
  quickChipText: { color: colors.forest, fontSize: 13, fontWeight: '700' },
  microcopy: { color: '#7F8A82', fontSize: 10, lineHeight: 16, textAlign: 'right' },
  resultHeader: { flexDirection: 'row-reverse', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 3 },
  resultHeaderCopy: { gap: 3, alignItems: 'flex-start' },
  sectionTitle: { color: colors.ink, fontSize: 21, fontWeight: '800', textAlign: 'right' },
  metricsRow: { flexDirection: 'row-reverse', gap: 8 },
  normalizationBox: { backgroundColor: colors.forestDeep, borderRadius: 15, padding: 14, gap: 8 },
  normalizationLabel: { color: '#B9CFC3', fontSize: 10, textAlign: 'right' },
  normalizedText: { color: colors.mint, fontSize: 20, lineHeight: 31, fontWeight: '700' },
  noteText: { color: colors.muted, fontSize: 11, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  wordList: { borderTopWidth: 1, borderColor: colors.line },
  wordRow: { paddingVertical: 13, gap: 10 },
  wordRowBorder: { borderTopWidth: 1, borderColor: '#EDF0EA' },
  wordMain: { flexDirection: 'row-reverse', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  wordRaw: { color: colors.ink, fontSize: 18, fontWeight: '800' },
  wordNormalized: { color: colors.muted, fontSize: 10, textAlign: 'right' },
  wordDetails: { gap: 10 },
  methodGroup: { gap: 7, borderTopWidth: 1, borderColor: '#EDF0EA', paddingTop: 8 },
  methodHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 7 },
  methodLabel: { color: colors.ink, fontSize: 10, fontWeight: '900', textAlign: 'right' },
  candidateRecord: { gap: 4, paddingVertical: 3 },
  candidateLine: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  candidateChip: { flexDirection: 'row-reverse', alignItems: 'center', gap: 7, borderRadius: 11, backgroundColor: colors.surfaceSoft, paddingVertical: 6, paddingHorizontal: 9 },
  candidateLabel: { color: colors.muted, fontSize: 9 },
  candidateValue: { color: colors.forest, fontSize: 14, fontWeight: '800' },
  candidateMeta: { color: colors.muted, fontSize: 9, lineHeight: 14, textAlign: 'right', writingDirection: 'rtl' },
  candidateSource: { color: colors.teal, fontSize: 8, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
  wordEvidence: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  ambiguityNote: { color: colors.gold, fontSize: 10, textAlign: 'right' },
  unmatchedText: { color: colors.muted, fontSize: 11, textAlign: 'right' },
  bitOrderBox: { backgroundColor: '#F7F8F3', borderRadius: 14, padding: 12, gap: 9 },
  bitOrderLabel: { color: colors.muted, fontSize: 10, textAlign: 'right' },
  traitWrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  letterTable: { borderTopWidth: 1, borderColor: colors.line },
  tableHeader: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderColor: colors.line, gap: 8 },
  tableHeaderText: { color: colors.muted, fontSize: 9, fontWeight: '800', textAlign: 'right' },
  tableLetter: { width: 52 },
  tableFeatures: { flex: 1 },
  tableBits: { width: 66, textAlign: 'left' },
  tableRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderColor: '#EDF0EA', gap: 8 },
  letterCell: { width: 52, flexDirection: 'row-reverse', alignItems: 'center', gap: 3 },
  letterGlyph: { width: 29, height: 29, backgroundColor: colors.mintSoft, borderRadius: 10, color: colors.forest, fontSize: 17, fontWeight: '800', textAlign: 'center', textAlignVertical: 'center' },
  letterCount: { color: colors.muted, fontSize: 8 },
  activeFeatures: { flex: 1, flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 4 },
  bitString: { width: 66, color: colors.teal, fontSize: 10, fontFamily: 'monospace', textAlign: 'left', letterSpacing: 0.3 },
  unclassified: { color: colors.muted, fontSize: 9, textAlign: 'right' },
  semanticCard: { gap: 12 },
  semanticStatusBox: { borderRadius: 13, backgroundColor: colors.surfaceSoft, padding: 12 },
  semanticStatusText: { color: colors.muted, fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  semanticWordRow: { paddingVertical: 13, gap: 9 },
  semanticWordHeading: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 7 },
  semanticSense: { gap: 7, borderRightWidth: 2, borderRightColor: '#D8E3D8', paddingRight: 10, paddingVertical: 4 },
  semanticSenseHeading: { flexDirection: 'row-reverse', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  semanticSenseNumber: { color: colors.forest, fontSize: 10, fontWeight: '800' },
  semanticSourceId: { color: colors.muted, fontSize: 8, fontFamily: 'monospace' },
  semanticDefinition: { color: colors.ink, fontSize: 13, lineHeight: 23, textAlign: 'right', writingDirection: 'rtl' },
  semanticLemmaText: { color: colors.teal, fontSize: 9, lineHeight: 16, textAlign: 'right', writingDirection: 'rtl' },
  semanticExamples: { gap: 4, paddingRight: 8, borderRightWidth: 1, borderRightColor: colors.line },
  semanticExample: { color: colors.muted, fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  semanticRelations: { gap: 5, paddingTop: 2 },
  semanticRelationHeading: { color: colors.muted, fontSize: 9, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  semanticRelationRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'baseline', gap: 5, borderRadius: 9, backgroundColor: '#F5F7F2', paddingHorizontal: 8, paddingVertical: 5 },
  semanticRelationLabel: { color: colors.teal, fontSize: 9, fontWeight: '800' },
  semanticRelatedTerm: { color: colors.forest, fontSize: 10, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  semanticRelatedDefinition: { width: '100%', color: colors.muted, fontSize: 9, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  semanticAttribution: { gap: 6, borderTopWidth: 1, borderColor: colors.line, paddingTop: 10 },
  semanticDisclaimer: { color: '#765E20', fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  semanticCredit: { color: colors.muted, fontSize: 9, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  semanticLinks: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 7 },
  semanticLinkButton: { borderRadius: radii.pill, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 10, paddingVertical: 6 },
  semanticLinkText: { color: colors.teal, fontSize: 9, fontWeight: '800' },
  tableRemainder: { color: colors.muted, paddingTop: 8, fontSize: 9, textAlign: 'right' },
  bottomCallout: { backgroundColor: colors.mintSoft, borderRadius: 19, padding: 16, flexDirection: 'row-reverse', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#D7E7B8' },
  calloutMark: { color: colors.forest, fontSize: 22, fontWeight: '800' },
  calloutCopy: { flex: 1, gap: 3 },
  calloutTitle: { color: colors.forest, fontSize: 13, fontWeight: '800', textAlign: 'right' },
  calloutText: { color: '#53695C', fontSize: 10, lineHeight: 16, textAlign: 'right' },
});
