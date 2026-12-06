import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  AppShell,
  Badge,
  Card,
  Eyebrow,
  MetricCard,
  SectionHeading,
  TraitPill,
} from '../components/Shared';
import { ROOT_HELDOUT_RULE_EVALUATION } from '../core/morphology';
import { formatArabicNumber } from '../core/arabicLab';
import { colors } from '../theme';

const REVIEW_ITEMS = [
  {
    index: '١',
    title: 'الصرف الجذري حقيقة لغوية؛ لكنه ليس الوصف الوحيد.',
    detail: 'العربية تجمع الجذر والوزن مع السوابق واللواصق والتصريف. لذلك يلزم نموذج يغطي الجذور الثلاثية والرباعية، والاقتراض، واللهجات، واللواصق، لا قالب واحد فقط.',
    tone: 'green' as const,
    label: 'مدعوم جزئياً',
  },
  {
    index: '٢',
    title: 'النظرية التراثية فرضية موثقة، لا قانون شامل لكل مادة.',
    detail: 'يشرح ابن جني الاشتقاق الأكبر بتقاليب المادة، لكنه يصرح في «الخصائص» ج ٢، ص ١٤٠: «لا ندعي أن هذا مستمر في جميع اللغة». لذا تُستخدم التقاليب لاستكشاف الشواهد، ولا تُدمج دلالاتها أو تُعمم بلا توثيق معجمي وتحكيم.',
    tone: 'gold' as const,
    label: 'مشروط بالشاهد',
  },
  {
    index: '٣',
    title: 'HDC طريقة تمثيل، لا نموذجاً توليدياً جاهزاً.',
    detail: 'يمكن تنفيذ الربط بـ XOR والتجميع بالتصويت على متجهات ثنائية، لكن ذلك لا يمنح المتجهات معنى تلقائياً. يلزم تعريف التمثيل، والتعلّم أو قواعده، ومهمة تقييم واضحة.',
    tone: 'coral' as const,
    label: 'يحتاج تجربة',
  },
  {
    index: '٤',
    title: 'المولّد الحالي رمزيٌ ومقيّد بالمصدر، لا نموذج لغوي عصبي.',
    detail: 'يستعمل فقط عناصر دلالية يدوّنها الباحث ويربطها بمقتطف موثّق، ويختار مصدراً واحداً في كل تشغيل. يركّب العناصر بترتيب الحروف ولا يستنبط معنى من الاقتباس الخام؛ الناتج فرضية بحثية لا تعريف معجمي.',
    tone: 'gold' as const,
    label: 'نسخة أولى قابلة للفحص',
  },
  {
    index: '٥',
    title: 'الفضاء الزائدي فرضية ملاءمة للبنية الهرمية.',
    detail: 'قد يكون مفيداً حين تكون الشجرة/العلاقات الهرمية هي المهمة. لا توجد نتيجة مسبقة تضمن أن ٣٢ أو ٦٤ بُعداً تكفي أو أن الأداء سيتفوق على تمثيل إقليدي أو خط أساس آخر.',
    tone: 'green' as const,
    label: 'يُختبر بالمقارنة',
  },
];

const METHODOLOGY_LESSONS = [
  {
    label: 'الجرجاني · النظم',
    title: 'نمذج العلاقات قبل جمع دلالات الكلمات.',
    body: 'يصف «دلائل الإعجاز» النظم بأنه تعليق الكلم بعضها ببعض. مسار البحث هو رسم موثق لعلاقات الجملة، مع بقاء الحذف والضمير والتقديم والبلاغة شروحاً تحتاج شاهداً ومراجعة؛ لا يدّعي المولّد الحرفي الحالي تنفيذ ذلك.',
    tone: 'green' as const,
  },
  {
    label: 'ابن جني · الاشتقاق الأكبر',
    title: 'التقليب يولّد سؤالاً للمعجم، لا معنى جاهزاً.',
    body: 'لا نوسم التقاليب الستة تلقائياً بمعنى واحد. نطلب شاهداً معجمياً واستعمالياً لكل علاقة، ونبقي المهمل أو غير الموثق بلا استنتاج، ونحجز عائلات الجذر كاملة عند الاختبار.',
    tone: 'gold' as const,
  },
  {
    label: 'arabiyya-mcp · طبقات الدليل',
    title: 'افصل النقل عن القاعدة وعن الترجيح.',
    body: 'MCP بروتوكول لربط العميل بأدوات، لا نموذج ضغط. يسجل المنهج نوع الناتج ومصدره وإصداره وحدوده؛ وتُعرض مخرجات التحليل الإحصائي كمرشحات، لا كنص تراثي أو حكم قطعي.',
    tone: 'violet' as const,
  },
];

const ROADMAP = [
  {
    number: '01',
    title: 'ابنِ بيانات موثّقة',
    body: 'اجمع كلمات مشكولة وغير مشكولة مع الجذر والوزن واللواصق والمعنى والسياق. اجعل أكثر من خبير يراجع العيّنات، وسجّل الخلاف بدلاً من إخفائه.',
    output: 'مجموعة بيانات + دليل وسم',
  },
  {
    number: '02',
    title: 'اختبر مكوّناً واحداً كل مرة',
    body: 'قارن النص الحرفي، ثم الصرف، ثم رسم العلاقات، ثم سمات الصوت أو HDC كلّاً على حدة. في اختبار الجذر اذكر هل الفئات معروفة أم محجوبة؛ المصنف المغلق لا يتنبأ بجذر غائب عن التدريب.',
    output: 'تقسيم واضح + دراسة إزالة مكوّنات',
  },
  {
    number: '03',
    title: 'قِس على الجهاز المستهدف',
    body: 'سجّل الدقة، والكمون، والذاكرة، والطاقة لكل عينة على هاتف محدد. قارن تنفيذاً محسّناً بخط أساس مضبوط؛ لا تستنتج الطاقة من كون العمليات بتّية فقط.',
    output: 'نتائج قابلة لإعادة الإنتاج',
  },
];

export default function MethodScreen() {
  return (
    <AppShell active="method">
      <View style={styles.heading}>
        <Badge tone="gold">ورشة ٠٣ · قراءة نقدية</Badge>
        <Text style={styles.title}>حوّل الادعاء إلى تجربة.</Text>
        <Text style={styles.intro}>الفكرة تستحق نموذجاً أولياً، لكن بعض الأرقام والاستنتاجات في الطرح تحتاج بيانات ومقارنة قبل وصفها كحقائق.</Text>
      </View>

      <View style={styles.summaryCard}>
        <View style={styles.summaryMark}><Text style={styles.summaryMarkText}>؟</Text></View>
        <View style={styles.summaryCopy}>
          <Text style={styles.summaryEyebrow}>الخلاصة العلمية</Text>
          <Text style={styles.summaryTitle}>الأساس البنيوي واعد؛ التفوق والكلفة ما زالا سؤالين مفتوحين.</Text>
          <Text style={styles.summaryBody}>نفصل النقل والقاعدة والترجيح وتأويل الباحث. نمثل الجذر والوزن والسياق وعلاقات الجملة كقنوات قابلة للاختبار؛ لا نعامل الحروف كمعانٍ ثابتة، ولا ندّعي ضغطاً بلا قياس استعادة وأداء.</Text>
        </View>
      </View>

      <Card>
        <SectionHeading eyebrow="صرف عربي · بيانات وقواعد محدودة" title="توسعة موثّقة، لا ادعاء بمحلّل شامل" trailing={<Badge tone="green">CC BY 4.0</Badge>} />
        <Text style={styles.reviewDetail}>أُضيف فهرس ar-conjugation: ٤٨٢ نموذجاً معجمياً من ٣٨٧ جذراً، و١٧٬٣٤٦ مدخلاً سطحياً بعد استبعاد ١٣ نموذجاً تجريدياً. ويعرض التطبيق ١٨ قالباً ثلاثيّاً حتمياً من جدول أوزان «متن بناء الأفعال». الفهرس استرجاع مباشر؛ القواعد مطابقة قالبية؛ ومصنف HDC تجربة ثالثة منفصلة.</Text>
        <View style={styles.morphologyMetrics}>
          <MetricCard label="الجذور المحجوبة" value={formatArabicNumber(ROOT_HELDOUT_RULE_EVALUATION.testRootCount)} note={`من ${formatArabicNumber(ROOT_HELDOUT_RULE_EVALUATION.trainRootCount + ROOT_HELDOUT_RULE_EVALUATION.testRootCount)} جذراً صحيحاً ثلاثياً`} accent={colors.gold} />
          <MetricCard label="قاعدة · الماضي" value={`${formatArabicNumber(ROOT_HELDOUT_RULE_EVALUATION.past.patternAndRootCandidateCorrect)}/${formatArabicNumber(ROOT_HELDOUT_RULE_EVALUATION.past.forms)}`} note="تضمين الجذر والوزن الصحيحين ضمن المرشحات" accent={colors.teal} />
          <MetricCard label="قاعدة · المضارع" value={`${formatArabicNumber(ROOT_HELDOUT_RULE_EVALUATION.imperfect.patternAndRootCandidateCorrect)}/${formatArabicNumber(ROOT_HELDOUT_RULE_EVALUATION.imperfect.forms)}`} note="تضمين الجذر والوزن الصحيحين ضمن المرشحات" accent={colors.violet} />
        </View>
        <Text style={styles.reviewDetail}>اختبار الجذر المحجوب ثابت ببذرة موثقة: ١٢ جذراً للاختبار و٥٠ في الشطر المقابل من مجموعة المرجع؛ هذا الشطر ليس تدريباً للقواعد الثابتة. تُستخدم سجلات ar-conjugation للكلمات والوسوم الذهبية فقط، ولا يستدعي تقييم القاعدة فهرسها أو يستخدمه بديلاً. الأرقام استدعاء مجموعة المرشحات، لا ترتيباً Top‑1، على ١٢ كلمة ماضٍ و١٢ مضارع فقط؛ أربع حالات من كل زمن امتنعت فيها القواعد. النطاق: فعل ثلاثي صحيح، مفرد غائب، ماضٍ أو مضارع. لا تغطي القواعد هنا المعتلّ أو المهموز أو المضعّف أو الرباعي أو اللواصق.</Text>
        <Text style={styles.dataAttribution}>النسبة: Wael Tellat (2026), ar-conjugation، CC BY 4.0، اعتماداً على Antoine El-Dahdah، معجم تصريف الأفعال العربية، ط ٦ (٢٠٠٧). القوالب: OpenArabee contributors، reference/abwab.bina-35.json، CC BY 4.0؛ من «متن بناء الأفعال»، ص ٥٥٧–٥٦٨ في إعادة طبع ١٩٤٩، مع تسجيل عدم اليقين في نسبة المتن. التوثيق والبذور والتغييرات في docs/MORPHOLOGY_DATA_AR.md.</Text>
      </Card>

      <Card>
        <SectionHeading eyebrow="فصل المعرفة عن التوقع" title="مراجعة الركائز الأربع" />
        <View style={styles.reviewList}>
          {REVIEW_ITEMS.map((item, index) => (
            <View key={item.index} style={[styles.reviewItem, index > 0 && styles.reviewBorder]}>
              <View style={styles.reviewIndex}><Text style={styles.reviewIndexText}>{item.index}</Text></View>
              <View style={styles.reviewCopy}>
                <View style={styles.reviewTop}>
                  <Badge tone={item.tone}>{item.label}</Badge>
                </View>
                <Text style={styles.reviewTitle}>{item.title}</Text>
                <Text style={styles.reviewDetail}>{item.detail}</Text>
              </View>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <SectionHeading eyebrow="مراجعة المصادر التي أرسلتها" title="من الحرف إلى العلاقة، ومن الادعاء إلى الدليل" />
        <View style={styles.methodologyLessons}>
          {METHODOLOGY_LESSONS.map((item, index) => (
            <View key={item.label} style={[styles.methodologyLesson, index > 0 && styles.reviewBorder]}>
              <Badge tone={item.tone}>{item.label}</Badge>
              <Text style={styles.reviewTitle}>{item.title}</Text>
              <Text style={styles.reviewDetail}>{item.body}</Text>
            </View>
          ))}
        </View>
        <View style={styles.compressionNote}>
          <Text style={styles.compressionNoteTitle}>الضغط الدلالي نتيجة تُقاس، لا خاصية يضمنها الرسم.</Text>
          <Text style={styles.reviewDetail}>نقارن حجم التمثيل ومقدار استعادة العلاقات/المهمة بخط أساس حرفي أو صرفي، عند جودة متقاربة. إذا زادت الرموز أو ضاع معنى مهم، لا يكون هذا ضغطاً ناجحاً.</Text>
        </View>
      </Card>

      <Card style={styles.utfCard}>
        <View style={styles.utfTop}>
          <View style={styles.utfIcon}><Text style={styles.utfIconText}>UTF</Text></View>
          <View style={styles.utfTitleStack}>
            <Eyebrow>تصحيح مهم</Eyebrow>
            <Text style={styles.utfTitle}>لا تستبدل الترميز بتمثيل بحثي.</Text>
          </View>
        </View>
        <Text style={styles.utfBody}>ASCII معيار تاريخي محدود، أما النص العربي الحديث فيُمثَّل عادةً بنقاط Unicode ويُنقل بترميزات مثل UTF-8. المصفوفة الصواتية قد تكون ميزة إضافية داخل نموذج، لكنها لا تلغي الحاجة لقراءة النص وتطبيعه أو تمثيل الحروف غير المعروفة.</Text>
        <View style={styles.utfChips}>
          <TraitPill tone="neutral">Unicode: هوية الحرف</TraitPill>
          <TraitPill tone="green">السمات: وصف تجريبي</TraitPill>
          <TraitPill tone="gold">لا يوجد استبدال مباشر</TraitPill>
        </View>
      </Card>

      <Card>
        <SectionHeading eyebrow="من الفكرة إلى ورقة قابلة للتحكيم" title="خطة بحث من ثلاث مراحل" />
        <View style={styles.roadmap}>
          {ROADMAP.map((step, index) => (
            <View key={step.number} style={styles.roadmapStep}>
              <View style={styles.roadmapRail}>
                <View style={[styles.roadmapNumber, index === 0 && styles.roadmapNumberActive]}>
                  <Text style={[styles.roadmapNumberText, index === 0 && styles.roadmapNumberTextActive]}>{step.number}</Text>
                </View>
                {index < ROADMAP.length - 1 ? <View style={styles.roadmapLine} /> : null}
              </View>
              <View style={styles.roadmapCopy}>
                <Text style={styles.roadmapTitle}>{step.title}</Text>
                <Text style={styles.roadmapBody}>{step.body}</Text>
                <View style={styles.outputPill}><Text style={styles.outputText}>{step.output}</Text></View>
              </View>
            </View>
          ))}
        </View>
      </Card>

      <View style={styles.metricsGrid}>
        <MetricCard label="الصرف" value="F1" note="الجذر / الوزن" accent={colors.teal} />
        <MetricCard label="التعميم" value="OOV" note="جذور غير مرئية" accent={colors.coral} />
        <MetricCard label="الزمن" value="ms" note="لكل كلمة" accent={colors.gold} />
        <MetricCard label="الطاقة" value="J" note="لكل عيّنة" accent={colors.violet} />
      </View>
      <Text style={styles.metricsNote}>حدّد المقاييس وخطوط الأساس قبل التجربة؛ لا تُحوّل أرقاماً مثل «خفض معاملات ٨٠٪» أو «٠٫٠٠١ واط» إلى نتائج إلا بعد قياس منشور قابل للتكرار.</Text>

      <View style={styles.nextStepCard}>
        <Text style={styles.nextStepKicker}>النطاق الحالي</Text>
        <Text style={styles.nextStepTitle}>مولّد تركيبي أولي، لا نموذج لغوي عام.</Text>
        <Text style={styles.nextStepText}>يضم التطبيق مصنف HDC للصرف، وفهرس أفعال مرخّصاً وقوالب اشتقاق محدودة، ومولّداً رمزياً يبني تراكيب من فرضيات حروف موثقة ومدخلة يدوياً. لا يوجد corpus جاهز لمعاني الحروف التراثية، ولا يستخرج التطبيق تلك المعاني تلقائياً من الكتب، ولا تثبت الأدوات صحة الفرضيات أو تفوقاً معمارياً.</Text>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 8, alignItems: 'flex-start', paddingHorizontal: 2 },
  title: { color: colors.ink, fontSize: 28, lineHeight: 38, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  intro: { color: colors.muted, fontSize: 12, lineHeight: 20, maxWidth: 650, textAlign: 'right', writingDirection: 'rtl' },
  summaryCard: { backgroundColor: colors.forest, borderRadius: 22, padding: 18, flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 12 },
  summaryMark: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.mint, alignItems: 'center', justifyContent: 'center' },
  summaryMarkText: { color: colors.forest, fontSize: 18, fontWeight: '900' },
  summaryCopy: { flex: 1, gap: 6 },
  summaryEyebrow: { color: '#C7DEA9', fontSize: 9, fontWeight: '800', textAlign: 'right' },
  summaryTitle: { color: colors.white, fontSize: 17, lineHeight: 25, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  summaryBody: { color: '#C6D8CD', fontSize: 11, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
  reviewList: { borderTopWidth: 1, borderColor: colors.line },
  reviewItem: { flexDirection: 'row-reverse', alignItems: 'flex-start', gap: 11, paddingVertical: 13 },
  reviewBorder: { borderTopWidth: 1, borderColor: '#EDF0EA' },
  reviewIndex: { width: 27, height: 27, borderRadius: 9, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  reviewIndexText: { color: colors.teal, fontSize: 11, fontWeight: '900' },
  reviewCopy: { flex: 1, gap: 5 },
  reviewTop: { flexDirection: 'row-reverse', justifyContent: 'flex-start' },
  reviewTitle: { color: colors.ink, fontSize: 13, lineHeight: 19, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  reviewDetail: { color: colors.muted, fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  methodologyLessons: { borderTopWidth: 1, borderColor: colors.line },
  methodologyLesson: { paddingVertical: 12, gap: 5, alignItems: 'flex-start' },
  compressionNote: { borderRadius: 13, backgroundColor: colors.violetSoft, padding: 12, gap: 5 },
  compressionNoteTitle: { color: '#3D385E', fontSize: 10, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  utfCard: { backgroundColor: '#F7F8F3' },
  utfTop: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  utfIcon: { backgroundColor: colors.forest, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 9 },
  utfIconText: { color: colors.mint, fontFamily: 'monospace', fontSize: 10, fontWeight: '800' },
  utfTitleStack: { flex: 1, gap: 3, alignItems: 'flex-start' },
  utfTitle: { color: colors.ink, fontSize: 15, fontWeight: '800', textAlign: 'right' },
  utfBody: { color: colors.muted, fontSize: 11, lineHeight: 19, textAlign: 'right', writingDirection: 'rtl' },
  utfChips: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 },
  roadmap: { gap: 0, borderTopWidth: 1, borderColor: colors.line, paddingTop: 13 },
  roadmapStep: { flexDirection: 'row-reverse', gap: 12, minHeight: 116 },
  roadmapRail: { alignItems: 'center', width: 34 },
  roadmapNumber: { width: 29, height: 29, borderRadius: 10, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  roadmapNumberActive: { backgroundColor: colors.mint },
  roadmapNumberText: { color: colors.muted, fontSize: 10, fontWeight: '900' },
  roadmapNumberTextActive: { color: colors.forest },
  roadmapLine: { flex: 1, width: 1, backgroundColor: colors.line, marginVertical: 4 },
  roadmapCopy: { flex: 1, paddingBottom: 18, gap: 5, alignItems: 'flex-start' },
  roadmapTitle: { color: colors.ink, fontSize: 14, fontWeight: '800', textAlign: 'right' },
  roadmapBody: { color: colors.muted, fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  outputPill: { backgroundColor: colors.tealSoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5, marginTop: 2 },
  outputText: { color: colors.teal, fontSize: 9, fontWeight: '800' },
  morphologyMetrics: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  dataAttribution: { color: colors.teal, fontSize: 8, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
  metricsGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  metricsNote: { color: colors.muted, fontSize: 10, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl', paddingHorizontal: 2 },
  nextStepCard: { backgroundColor: colors.violetSoft, borderRadius: 21, borderWidth: 1, borderColor: '#DAD7E9', padding: 17, gap: 6 },
  nextStepKicker: { color: colors.violet, fontSize: 9, fontWeight: '900', textAlign: 'right' },
  nextStepTitle: { color: '#3D385E', fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
  nextStepText: { color: '#5F5B78', fontSize: 10, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl' },
});
