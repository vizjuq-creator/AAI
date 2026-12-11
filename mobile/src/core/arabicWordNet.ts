import {
  loadAwnIndexShard,
  loadAwnSenseShard,
  type AwnIndexShard,
  type AwnSenseShard,
  type AwnSenseTuple,
} from './data/awn4/awn4ShardLoaders.ts';
import awn4Manifest from './data/awn4/manifest.json' with { type: 'json' };
import { normalizeArabic } from './arabicLab.ts';

const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/u;
const REMOVE_MARKS = /[\u0610-\u061a\u064b-\u065f\u0670-\u06ed]/gu;
const FOLD_MARKED = /[أإآٱؤئىـ]/gu;
const MARKED_FOLDS: Record<string, string> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ٱ: 'ا',
  ؤ: 'و',
  ئ: 'ي',
  ى: 'ي',
  ـ: '',
};
const MAX_SENSES_RETURNED = 6;
const MAX_RELATION_SENSES = 6;
const MAX_RELATION_PREVIEWS_PER_SENSE = 4;

const indexShardCache = new Map<string, Promise<AwnIndexShard | null>>();
const senseShardCache = new Map<string, Promise<AwnSenseShard | null>>();

export const ARABIC_WORDNET_SOURCE = {
  title: 'Arabic WordNet',
  version: String(awn4Manifest.version),
  release: String(awn4Manifest.upstreamRelease),
  releaseUrl: String(awn4Manifest.upstreamReleaseUrl),
  doi: `https://doi.org/${awn4Manifest.doi}`,
  licenseName: String(awn4Manifest.license.name),
  licenseUrl: String(awn4Manifest.license.url),
  attribution: 'Salah Abdo · Open English WordNet Team · Princeton WordNet',
  translationNote: String(awn4Manifest.translationDisclosure),
} as const;

export type AwnMatchType =
  | 'exact-vocalized'
  | 'unvocalized'
  | 'diacritics-fallback'
  | 'no-match';

export type AwnRelatedSense = {
  relationType: string;
  relationLabel: string;
  synsetId: string;
  lemmas: string[];
  definition: string;
};

export type AwnArabicSense = {
  id: string;
  partOfSpeech: string;
  definitions: string[];
  lemmas: string[];
  examples: string[];
  relationCount: number;
  relatedSenses: AwnRelatedSense[];
};

export type ArabicWordNetLookup = {
  query: string;
  normalized: string;
  matchType: AwnMatchType;
  totalSenses: number;
  bareSpellingSenses: number;
  senses: AwnArabicSense[];
  source: typeof ARABIC_WORDNET_SOURCE;
};

type StoredSense = {
  id: string;
  tuple: AwnSenseTuple;
};

const RELATION_LABELS: Record<string, string> = {
  hypernym: 'أعمّ منه',
  hyponym: 'أخصّ منه',
  instance_hypernym: 'فئة أعمّ',
  instance_hyponym: 'مثال أخصّ',
  similar: 'قريب دلالياً',
  also: 'مرتبط أيضاً',
  attribute: 'صفة/خاصية',
  entails: 'يستلزم',
  is_entailed_by: 'يستلزمه',
  causes: 'يسبّب',
  is_caused_by: 'ينتج عن',
  mero_part: 'جزء من',
  holo_part: 'يشتمل على جزء',
  mero_member: 'عضو في',
  holo_member: 'يضمّ أعضاء',
  mero_substance: 'مادته',
  holo_substance: 'مادته/مكوّنه',
  domain_topic: 'مجال موضوعي',
  has_domain_topic: 'له مجال موضوعي',
  domain_region: 'مجال جغرافي',
  has_domain_region: 'ينتمي لمجال جغرافي',
  exemplifies: 'يجسّد',
  is_exemplified_by: 'يُجسَّد بـ',
};

const RELATION_PREVIEW_PRIORITY = [
  'hypernym',
  'instance_hypernym',
  'similar',
  'attribute',
  'hyponym',
  'instance_hyponym',
  'entails',
  'is_entailed_by',
  'causes',
  'is_caused_by',
  'mero_part',
  'holo_part',
  'mero_member',
  'holo_member',
  'mero_substance',
  'holo_substance',
  'also',
  'domain_topic',
  'has_domain_topic',
  'domain_region',
  'has_domain_region',
  'exemplifies',
  'is_exemplified_by',
] as const;

function cachedShard<T>(
  cache: Map<string, Promise<T | null>>,
  key: string,
  loader: (bucket: string) => Promise<T | null>,
): Promise<T | null> {
  const cached = cache.get(key);
  if (cached) return cached;
  const pending = loader(key).catch((error: unknown) => {
    cache.delete(key);
    throw error;
  });
  cache.set(key, pending);
  return pending;
}

function loadIndex(bucket: string): Promise<AwnIndexShard | null> {
  return cachedShard(indexShardCache, bucket, loadAwnIndexShard);
}

function loadSenses(bucket: string): Promise<AwnSenseShard | null> {
  return cachedShard(senseShardCache, bucket, loadAwnSenseShard);
}

function bucketForSynset(id: string): string | null {
  const match = /^awn4-(\d{8})-[nvars]$/u.exec(id);
  return match ? match[1]!.slice(0, 3) : null;
}

async function loadRecords(ids: readonly string[]): Promise<Map<string, StoredSense>> {
  const idsByBucket = new Map<string, string[]>();
  for (const id of new Set(ids)) {
    const bucket = bucketForSynset(id);
    if (!bucket) continue;
    const bucketIds = idsByBucket.get(bucket) ?? [];
    bucketIds.push(id);
    idsByBucket.set(bucket, bucketIds);
  }

  const loadedShards = await Promise.all(
    Array.from(idsByBucket.keys(), async (bucket) => [bucket, await loadSenses(bucket)] as const),
  );
  const shardByBucket = new Map(loadedShards);
  const records = new Map<string, StoredSense>();
  for (const [bucket, bucketIds] of idsByBucket) {
    const shard = shardByBucket.get(bucket);
    if (!shard) continue;
    for (const id of bucketIds) {
      const tuple = shard[id];
      if (tuple) records.set(id, { id, tuple });
    }
  }
  return records;
}

function normalizeMarked(value: string): string {
  return value
    .normalize('NFC')
    .replace(/ـ/gu, '')
    .replace(FOLD_MARKED, (character) => MARKED_FOLDS[character] ?? character);
}

function matchingExactVocalization(word: string, senses: readonly StoredSense[]): StoredSense[] {
  const query = normalizeMarked(word);
  return senses.filter(({ tuple }) => tuple[2].some((lemma) => normalizeMarked(lemma) === query));
}

function selectedRelationEdges(relations: AwnSenseTuple[4]): Array<[string, string]> {
  const selected: Array<[string, string]> = [];
  const selectedTargets = new Set<string>();
  for (const relationType of RELATION_PREVIEW_PRIORITY) {
    const relation = relations.find(([type, target]) => type === relationType && !selectedTargets.has(target));
    if (!relation) continue;
    selected.push(relation);
    selectedTargets.add(relation[1]);
    if (selected.length >= MAX_RELATION_PREVIEWS_PER_SENSE) return selected;
  }
  for (const [relationType, target] of relations) {
    if (selectedTargets.has(target) || !RELATION_LABELS[relationType]) continue;
    selected.push([relationType, target]);
    selectedTargets.add(target);
    if (selected.length >= MAX_RELATION_PREVIEWS_PER_SENSE) break;
  }
  return selected;
}

function makeArabicSense(
  stored: StoredSense,
  relatedRecords: ReadonlyMap<string, StoredSense>,
): AwnArabicSense {
  const [partOfSpeech, definitions, lemmas, examples, relationEdges] = stored.tuple;
  const relatedSenses: AwnRelatedSense[] = selectedRelationEdges(relationEdges).flatMap(([relationType, synsetId]) => {
    const related = relatedRecords.get(synsetId);
    if (!related) return [];
    const [, relatedDefinitions, relatedLemmas] = related.tuple;
    return [{
      relationType,
      relationLabel: RELATION_LABELS[relationType] ?? relationType,
      synsetId,
      lemmas: relatedLemmas,
      definition: relatedDefinitions[0] ?? '',
    }];
  });

  return {
    id: stored.id,
    partOfSpeech,
    definitions,
    lemmas,
    examples,
    relationCount: relationEdges.length,
    relatedSenses,
  };
}

export function partOfSpeechArabic(partOfSpeech: string): string {
  switch (partOfSpeech) {
    case 'n': return 'اسم';
    case 'v': return 'فعل';
    case 'a': return 'صفة';
    case 's': return 'صفة تابعة';
    case 'r': return 'ظرف';
    default: return partOfSpeech || 'غير محدد';
  }
}

/**
 * Find candidate AWN4 synsets by the displayed lemma. This is lexical lookup,
 * not contextual word-sense disambiguation, and it never emits a single “answer”.
 */
export async function lookupArabicWordNet(word: string): Promise<ArabicWordNetLookup> {
  const query = word.trim().normalize('NFC');
  const normalized = normalizeArabic(query).normalize('NFC');
  const empty = (matchType: AwnMatchType): ArabicWordNetLookup => ({
    query,
    normalized,
    matchType,
    totalSenses: 0,
    bareSpellingSenses: 0,
    senses: [],
    source: ARABIC_WORDNET_SOURCE,
  });
  const firstCharacter = Array.from(normalized)[0];
  if (!firstCharacter) return empty('no-match');
  const indexBucket = firstCharacter.codePointAt(0)!.toString(16).padStart(4, '0');
  const index = await loadIndex(indexBucket);
  const ids = index?.[normalized] ?? [];
  if (ids.length === 0) return empty('no-match');

  const directRecords = await loadRecords(ids);
  const orderedDirectRecords = ids.flatMap((id) => {
    const record = directRecords.get(id);
    return record ? [record] : [];
  });
  const isMarked = MARKS.test(query);
  const exactMarkedRecords = isMarked ? matchingExactVocalization(query, orderedDirectRecords) : [];
  const selectedRecords = exactMarkedRecords.length > 0 ? exactMarkedRecords : orderedDirectRecords;
  const matchType: AwnMatchType = isMarked
    ? exactMarkedRecords.length > 0 ? 'exact-vocalized' : 'diacritics-fallback'
    : 'unvocalized';
  if (selectedRecords.length === 0) return empty('no-match');

  const visibleRecords = selectedRecords.slice(0, MAX_SENSES_RETURNED);
  const relationRecords = visibleRecords.slice(0, MAX_RELATION_SENSES);
  const relationEdges = relationRecords.flatMap(({ tuple }) => selectedRelationEdges(tuple[4]));
  const relationTargets = await loadRecords(relationEdges.map(([, target]) => target));

  return {
    query,
    normalized,
    matchType,
    totalSenses: selectedRecords.length,
    bareSpellingSenses: orderedDirectRecords.length,
    senses: visibleRecords.map((record) => makeArabicSense(record, relationTargets)),
    source: ARABIC_WORDNET_SOURCE,
  };
}
