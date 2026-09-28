import { Season } from 'generated/prisma/client';
import {
  clearKeywordsCache,
  getKeywords,
  getCurrentSeason,
  noSharedKeyword,
  pickRandom,
  shuffle,
} from './menus.utils';

const makeDish = (titleFr: string) =>
  ({ titleFr, titleEn: '', id: 0, imageUrl: null, recipeId: null }) as any;

beforeEach(() => clearKeywordsCache());

describe('getCurrentSeason', () => {
  it('should return autumn_winter for october', () => {
    jest
      .spyOn(global, 'Date')
      .mockImplementation(() => ({ getMonth: () => 9 }) as any);
    expect(getCurrentSeason()).toBe(Season.autumn_winter);
    jest.restoreAllMocks();
  });

  it('should return spring_summer for june', () => {
    jest
      .spyOn(global, 'Date')
      .mockImplementation(() => ({ getMonth: () => 5 }) as any);
    expect(getCurrentSeason()).toBe(Season.spring_summer);
    jest.restoreAllMocks();
  });
});

describe('getKeywords', () => {
  it('should extract keywords and ignore empty words', () => {
    const keywords = getKeywords('poulet au citron');
    expect(keywords.has('poulet')).toBe(true);
    expect(keywords.has('citron')).toBe(true);
    expect(keywords.has('au')).toBe(false);
  });

  it('should return the same Set on second call (cache)', () => {
    const first = getKeywords('poulet rôti');
    const second = getKeywords('poulet rôti');
    expect(first).toBe(second);
  });

  it('should be case-insensitive', () => {
    const keywords = getKeywords('Poulet Rôti');
    expect(keywords.has('poulet')).toBe(true);
    expect(keywords.has('rôti')).toBe(true);
  });
});

describe('noSharedKeyword', () => {
  it('should return true if no shared keyword', () => {
    const a = makeDish('poulet rôti');
    const b = makeDish('salade verte');
    expect(noSharedKeyword(a, b)).toBe(true);
  });

  it('should return false if dishes share a keyword', () => {
    const a = makeDish('poulet rôti');
    const b = makeDish('poulet sauce');
    expect(noSharedKeyword(a, b)).toBe(false);
  });

  it('should ignore empty words like "de", "au", "la"', () => {
    const a = makeDish('tarte au citron');
    const b = makeDish('soupe au potiron');
    // "au" est un mot vide, pas un mot-clé partagé
    expect(noSharedKeyword(a, b)).toBe(true);
  });
});

describe('pickRandom', () => {
  it('should return null for an empty array', () => {
    expect(pickRandom([])).toBeNull();
  });

  it('should return the only element of a single-item array', () => {
    expect(pickRandom(['a'])).toBe('a');
  });

  it('should return an element from the array', () => {
    const arr = [1, 2, 3];
    const result = pickRandom(arr);
    expect(arr).toContain(result);
  });
});

describe('shuffle', () => {
  it('should return an array of the same length', () => {
    const arr = [1, 2, 3, 4, 5];
    expect(shuffle(arr)).toHaveLength(arr.length);
  });

  it('should contain all original elements', () => {
    const arr = [1, 2, 3, 4, 5];
    const shuffled = shuffle(arr);
    expect(shuffled.sort()).toEqual([...arr].sort());
  });

  it('should not mutate the original array', () => {
    const arr = [1, 2, 3];
    const original = [...arr];
    shuffle(arr);
    expect(arr).toEqual(original);
  });
});
