import { describe, expect, it } from 'vitest';
import {
  findDuplicateCompetitionCode,
  getNextCompetitionCode,
  normalizeCompetitionCode
} from '@/domain/competitionCode';

describe('competitionCode', () => {
  it('normalizes competition codes safely', () => {
    expect(normalizeCompetitionCode('  cmp-04  ')).toBe('CMP-04');
    expect(normalizeCompetitionCode('')).toBe('');
  });

  it('starts at CMP-01 when no competitions exist', () => {
    expect(getNextCompetitionCode([])).toBe('CMP-01');
  });

  it('increments past deleted gaps instead of reusing existing highest codes', () => {
    // Regression: CMP-02 was deleted leaving 3 entries (CMP-01, CMP-03, CMP-04).
    // length + 1 used to generate CMP-04 (a duplicate!).
    expect(getNextCompetitionCode([
      { id: 'c1', code: 'CMP-01' },
      { id: 'c3', code: 'CMP-03' },
      { id: 'c4', code: 'CMP-04' }
    ])).toBe('CMP-05');
  });

  it('handles lower-case codes, non-CMP codes, and 3-digit rollover cleanly', () => {
    expect(getNextCompetitionCode([
      { id: 'c1', code: 'cmp-09' },
      { id: 'c2', code: 'QUIZ-01' }
    ])).toBe('CMP-10');

    expect(getNextCompetitionCode([
      { id: 'c99', code: 'CMP-99' }
    ])).toBe('CMP-100');
  });

  it('detects duplicate codes case-insensitively while ignoring excludeId', () => {
    const list = [
      { id: 'c1', code: 'CMP-01' },
      { id: 'c2', code: 'CMP-02' }
    ];
    expect(findDuplicateCompetitionCode(list, ' cmp-02 ')?.id).toBe('c2');
    expect(findDuplicateCompetitionCode(list, 'cmp-02', 'c2')).toBeUndefined();
    expect(findDuplicateCompetitionCode(list, 'CMP-03')).toBeUndefined();
  });
});
