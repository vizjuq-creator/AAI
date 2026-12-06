import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { GeneratedMeaningComponent, HeritageHypothesisSnapshot, LetterPosition } from '../core/heritageGenerator';
import { formatArabicNumber } from '../core/arabicLab';
import { colors } from '../theme';

/** Shows which approved researcher annotations contributed each generated motif. */
export function GenerationEvidenceTrace({
  components,
  hypotheses,
  positionLabel,
}: {
  components: GeneratedMeaningComponent[];
  hypotheses: HeritageHypothesisSnapshot[];
  positionLabel: (position: LetterPosition) => string;
}) {
  const hypothesesById = new Map(hypotheses.map((hypothesis) => [hypothesis.id, hypothesis]));

  return (
    <View style={styles.traceList}>
      {components.map((component) => {
        const hypothesisIds = Array.isArray(component.hypothesisIds) ? component.hypothesisIds : [];
        return (
          <View key={`${component.position}-${component.letter}-${component.motif}`} style={styles.traceItem}>
            <View style={styles.traceHeading}>
              <Text style={styles.traceLetter}>{component.letter}</Text>
              <View style={styles.traceHeadingCopy}>
                <Text style={styles.traceMotif}>الموتيف المولّد: «{component.motif}»</Text>
                <Text style={styles.traceMeta}>
                  الموضع {formatArabicNumber(component.position)} · {positionLabel(component.positionType)} · دعم {formatArabicNumber(component.support)} فرضية · تكرار نسبي {formatArabicNumber(component.probability * 100)}٪
                </Text>
              </View>
            </View>
            {hypothesisIds.length ? hypothesisIds.map((id) => {
              const hypothesis = hypothesesById.get(id);
              return (
                <View key={id} style={styles.hypothesisRecord}>
                  <Text style={styles.hypothesisRecordLabel}>فرضية الباحث المستخدمة · {id}</Text>
                  {hypothesis ? (
                    <>
                      <Text style={styles.hypothesisInterpretation}>{hypothesis.researcherInterpretation || 'لا يوجد تفسير محفوظ.'}</Text>
                      <Text style={styles.hypothesisMotifs}>
                        العناصر التي أُدخلت للنموذج: {Array.isArray(hypothesis.semanticMotifs) ? hypothesis.semanticMotifs.join(' · ') : 'غير محفوظة'}
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.missingSnapshot}>معرّف الفرضية محفوظ، لكن لقطة تفسيرها غير موجودة في هذا السجل.</Text>
                  )}
                </View>
              );
            }) : (
              <Text style={styles.missingSnapshot}>لا يحمل هذا المكوّن معرّفات فرضيات داعمة.</Text>
            )}
          </View>
        );
      })}
      <Text style={styles.traceCaveat}>
        هذا مسار لما أدخله الباحث إلى النموذج، وليس استدلالاً آلياً من الاقتباس ولا إثباتاً أن المصدر ينصّ مباشرةً على الموتيف.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  traceList: { gap: 7 },
  traceItem: { borderRadius: 11, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, padding: 9, gap: 7 },
  traceHeading: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 7 },
  traceLetter: { minWidth: 26, color: colors.violet, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  traceHeadingCopy: { flex: 1, gap: 2 },
  traceMotif: { color: colors.ink, fontSize: 9, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  traceMeta: { color: colors.muted, fontSize: 8, lineHeight: 14, textAlign: 'right', writingDirection: 'rtl' },
  hypothesisRecord: { borderRightWidth: 2, borderRightColor: colors.teal, backgroundColor: '#F7F8F3', padding: 8, gap: 3 },
  hypothesisRecordLabel: { color: colors.teal, fontSize: 8, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  hypothesisInterpretation: { color: colors.ink, fontSize: 9, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  hypothesisMotifs: { color: colors.muted, fontSize: 8, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
  missingSnapshot: { color: colors.coral, fontSize: 8, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
  traceCaveat: { color: colors.muted, fontSize: 8, lineHeight: 13, textAlign: 'right', writingDirection: 'rtl' },
});
