export type RelationalEvidenceKind = 'syntactic' | 'semantic' | 'discourse' | 'rhetorical' | 'other';
export type RelationalEvidenceStatus = 'direct' | 'inferred' | 'uncertain';

/**
 * Return a unique UTF-16 span for a literal substring. Requiring uniqueness prevents
 * a repeated phrase from being silently attached to the wrong occurrence.
 */
function locateUniqueSpan(text: string, needle: string): { start: number; end: number } | { issue: 'empty' | 'missing' | 'ambiguous' } {
  const value = needle.trim();
  if (!value) return { issue: 'empty' };
  const start = text.indexOf(value);
  if (start < 0) return { issue: 'missing' };
  if (text.indexOf(value, start + 1) >= 0) return { issue: 'ambiguous' };
  return { start, end: start + value.length };
}

export type RelationalSpanDraft = {
  quotation: string;
  subject: string;
  object: string;
};

export type RelationalSpanResolution =
  | {
      valid: true;
      quotationStart: number;
      quotationEnd: number;
      subjectStart: number;
      subjectEnd: number;
      objectStart: number;
      objectEnd: number;
    }
  | {
      valid: false;
      field: 'quotation' | 'subject' | 'object';
      issue: 'empty' | 'missing' | 'ambiguous';
    };

/**
 * Resolve a researcher-entered relation triple to exact spans inside a saved source excerpt.
 * Offsets are zero-based UTF-16 code units, matching JavaScript String indexing.
 * This validates placement only; it does not validate the researcher's interpretation.
 */
export function resolveRelationalSpans(
  sourceExcerpt: string,
  draft: RelationalSpanDraft,
): RelationalSpanResolution {
  const quotation = locateUniqueSpan(sourceExcerpt, draft.quotation);
  if ('issue' in quotation) return { valid: false, field: 'quotation', issue: quotation.issue };

  const quotedText = sourceExcerpt.slice(quotation.start, quotation.end);
  const subject = locateUniqueSpan(quotedText, draft.subject);
  if ('issue' in subject) return { valid: false, field: 'subject', issue: subject.issue };
  const object = locateUniqueSpan(quotedText, draft.object);
  if ('issue' in object) return { valid: false, field: 'object', issue: object.issue };

  return {
    valid: true,
    quotationStart: quotation.start,
    quotationEnd: quotation.end,
    subjectStart: quotation.start + subject.start,
    subjectEnd: quotation.start + subject.end,
    objectStart: quotation.start + object.start,
    objectEnd: quotation.start + object.end,
  };
}
