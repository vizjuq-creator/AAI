# مِعيار — مختبر العربية

A browser-first, offline research workbench (also Android-compatible) for testing parts of the proposed Arabic phonosemantic / root-pattern / HDC idea. The app is an honest experimental prototype, not a trained Arabic language model and not evidence that the proposal outperforms existing systems.

## What is implemented

- Arabic-first RTL interface with six work areas: **رصد** (analyze), **مقارنة** (compare), **التدريب** (morphology baseline), **التوليد** (heritage-conditioned symbolic generator), **الدفتر** (source and experiment notebook), and **المنهج** (research notes).
- Local Arabic normalization with the original input kept visible and a small hand-authored articulatory feature table. The morphology index bundles a filtered, licensed reference set: 482 lexical verb paradigms, 387 roots, and 17,346 expanded surface entries (including inflections and derived nouns). Eleven small hand-authored examples remain only as an explicitly labeled fallback.
- Ambiguity is surfaced: unvowelled `كتب` can return multiple licensed lookup and rule-based candidates instead of pretending the spelling uniquely identifies a pattern; the two result types are displayed separately.
- An independent, offline **semantic-lexicon witness** from Arabic WordNet 4.1.0: search marked lemmas exactly when possible, otherwise return unranked candidate senses, Arabic glosses, examples, and resolved synset relations. The release contains 120,630 synsets and 297,150 relations under CC BY 4.0. Its Arabic translations were AI-assisted (Gemini and Claude), so results are evidence to inspect—not human-verified definitions, contextual disambiguation, or confirmation of a heritage interpretation. Semantic matches remain separate from morphology and root-pattern evidence; see [`docs/ARABIC_WORDNET_AR.md`](docs/ARABIC_WORDNET_AR.md) for attribution, checksums, transformations, and quality notes.
- Deterministic derivation-pattern rules from the first 18 source-verified triliteral entries in OpenArabee’s *Matn al-Bināʾ* table. The app can instantiate a past/imperfect template for a sound triliteral root and reverse-match 3ms past/imperfect forms; weak, hamzated, geminate, quadriliteral, suffixed, and other-person forms are explicitly out of scope.
- A one-click, offline morphology pipeline: derive a provenance-linked graph from the licensed paradigms, automatically merge/deduplicate labeled lemma and selected conjugation examples, split by root, train an HDC past-pattern classifier, and report accuracy, macro-F1, and a majority-class baseline. On the pinned data it extracts 18,310 explicit morphology links, then evaluates 1,436 unique examples (1,161 train / 275 test across 310 / 77 roots): 57% accuracy and 53% macro-F1 versus a 19% majority baseline. This evaluates pattern classification, not semantic interpretation.
- A reproducible root-held-out check for the fixed rules: among 12 held-out sound roots, the correct root+pattern appears in the candidate set for 8/12 past and 8/12 imperfect forms. This is candidate recall, not Top-1 accuracy; rules use no lexicon fallback in this evaluation.
- Deterministic 1-bit HDC demonstration: compare bundled examples or enter a custom form/root/pattern; inspect 1,024-bit feature-sequence/root and pattern vectors, XOR binding, Hamming similarity, a 64-bit window, and a shareable JSON report.
- A genuinely trainable on-device HDC prototype classifier: import one labeled lemma per licensed paradigm (482 examples), optionally add 968 selected imperfect/imperative cells (955 nonduplicate additions after the lemma set), assign an 80/20 split by root (310 train roots, 77 held-out roots for the lemma set), add researcher examples, train from consonant-feature sequences and written tashkeel when present, and evaluate locally. Common triliteral **past-pattern** labels are rendered fully vocalized from the source form/vowel metadata; imperfect forms are shown separately, and original labels are retained for audit. Unsupported or inconsistent labels are not silently rewritten. All examples of a root stay together; row actions move the whole root. Unmarked spelling is not treated as sukun. The root predictor is closed-set and cannot name an unseen root; it is a small discriminative baseline, not a generative LLM.
- A source-conditioned **symbolic generative prototype** for letter-meaning hypotheses: researchers attach letter/scope/position labels and operational semantic motifs to a cited notebook excerpt, explicitly approve them for training, then compile one source and one scope at a time into empirical per-letter motif distributions. Before generation it reports coverage for every input-letter occurrence, distinguishing an exact position-specific hypothesis, fallback to a general rule, and missing hypotheses. Each candidate can reveal the researcher-authored hypotheses behind each motif; saved runs retain full hypothesis snapshots for later audit. This traces model inputs, not proof that a quotation entails a motif. The prototype does not generate free-form prose or infer meanings from raw quotations.
- Poincaré distance calculation over **synthetic, untrained illustrative points**.
- A persistent, offline research notebook for source quotations, edition/page provenance, researcher interpretation, manually authored relation triples, structured letter hypotheses, HDC training examples, and saved generation runs. Relation endpoints and their supporting quotation must match unique spans in the saved excerpt; the notebook stores UTF-16 offsets for reproducible reference. Hypotheses are drafts until explicitly approved for the model; source text, relation labels, researcher motifs, and generated outputs remain separate. Records can be exported as JSON.
- An in-app research review that distinguishes heritage source claims, the researcher’s interpretation, and experimental results.

The analyzer, HDC trainer, and symbolic generator run on-device; no text is sent to a service. Notebook records persist locally, while the analyzer input itself is currently kept in memory.

## Use the heritage-conditioned generator

1. In **الدفتر**, add a source with author, book, edition, location, and the exact excerpt; classify it as **دلالة الحروف**.
2. Open **فرضيات** in the notebook. Link a letter hypothesis to that source, record scope and position, keep the researcher interpretation separate from the quotation, and enter one or more operational motifs. Explicitly approve only reviewed annotations for training.
3. In **التوليد**, select that single source and scope, train the local categorical model, and enter a letter sequence. Review the live position-by-position coverage report: it distinguishes exact positional entries from a general `any position` fallback and flags missing support before generation. Generate candidate motif compositions, then open a candidate’s evidence trace to inspect the exact approved researcher hypotheses behind each motif. The model abstains if a required letter/position has no approved hypothesis. Saving the run retains a full hypothesis snapshot and the source excerpt so the trace remains inspectable in the notebook.

No historical theories are pre-filled. The motif labels are researcher annotations; the app does not read or interpret the quotation automatically.

## Run the web app (no Android SDK required)

The Expo Router app in [`mobile/`](mobile/) runs in a desktop or mobile browser. Notebook data is stored locally in the current browser profile; the app does not send text to a service.

```bash
cd mobile
npm ci
npm run web
```

To produce static web files for hosting, run:

```bash
cd mobile
npm run export:web
```

Expo writes the static site to `mobile/dist/` (ignored by Git). Serve that directory with a static web host. The browser build is the easiest way to try the app when no Android tooling is available.

## Android (optional)

```bash
cd mobile
npm run android
```

`npm run android` expects an Android emulator or Expo Go device. For a local native build, use `npx expo run:android` after installing a compatible JDK and Android SDK.

Checks:

```bash
cd mobile
npm run typecheck
npm test
```

See [`METHODOLOGY_REVIEW_AR.md`](METHODOLOGY_REVIEW_AR.md) for the source review and revised relational methodology, [`docs/MORPHOLOGY_DATA_AR.md`](docs/MORPHOLOGY_DATA_AR.md) for morphology data attribution, licences, splits, and evaluation, [`docs/ARABIC_WORDNET_AR.md`](docs/ARABIC_WORDNET_AR.md) for semantic lexicon attribution, limits, and integration details, [`RESEARCH_REVIEW.md`](RESEARCH_REVIEW.md) for the technical sanity check, and [`RESEARCH_PROGRAM_AR.md`](RESEARCH_PROGRAM_AR.md) for the Arabic-first research charter and experiment plan.

## Important limitations

- The grapheme feature assignments are broad, hand-authored approximations; they do not encode semantic meaning and do not fully resolve context-sensitive Arabic pronunciation.
- Morphology results are either indexed lookups over a CC BY 4.0 verb-conjugation dataset, deterministic matches against 18 cited triliteral templates, or separately labeled editorial examples. The rules abstain on weak, hamzated, and geminate roots, quadriliterals, clitics, and forms beyond 3ms past/imperfect; the lexical dataset is not a general Arabic lexicon or full analyzer. See [`docs/MORPHOLOGY_DATA_AR.md`](docs/MORPHOLOGY_DATA_AR.md) for exact counts, attribution, the held-out-root protocol, and limitations.
- Arabic WordNet candidate glosses do not certify the intended meaning in a sentence: lookup is by lemma spelling, preserves multiple senses without ranking, and does not perform word-sense disambiguation. The upstream says glosses were AI-assisted and does not establish independent human review of each Arabic definition. The resource is a modern lexical network translated from English, not a classical Arabic authority and not evidence for a letter-level theory.
- HDC vectors use a seeded pseudo-random generator and a toy feature bundling scheme. Similarity scores describe this encoding, not human meaning, linguistic quality, or energy use.
- The Poincaré points are constructed for illustration; no embedding was trained.
- Relational annotations are researcher-entered, not produced by a parser. Exact-match checks establish only that the quoted spans occur in the saved excerpt; they do not validate a syntactic or semantic interpretation.
- The heritage-conditioned generator is a transparent count-based compositional baseline over researcher-entered motifs, not a neural language model. It does not read historical prose automatically, and this repository ships no sourced letter-meaning corpus; users must verify and enter each edition, location, quotation, and interpretation.
- Generated motif sequences are hypotheses, not lexical definitions. The per-letter frequency product assumes independent positions and is not a calibrated probability of semantic truth; disagreements remain source- and scope-specific.
- Claims such as “80% fewer parameters,” “0.001 W,” and “Arabic is uniquely optimal” are not built into the app because they require evidence and controlled comparisons.
