import { TEST_BUILD_FOLDERS, type LookbookPhoto } from '../data/testBuildFolders';

/** One record in the crate: a single spread, in the order the stack plays them. */
export interface CrateItem {
  index: number;
  categoryIndex: number;
  categoryId: string;
  categoryName: string;
  /** 0 = category cover, then 01 men, 02 women, ... (data is already ordered that way) */
  page: number;
  /** Men's or women's look, read from the spread file name (AD17.M-v3.jpg); null for covers */
  gender: 'M' | 'W' | null;
  photo: LookbookPhoto;
}

export interface CrateCategory {
  id: string;
  name: string;
  /** Index of the category's cover inside CRATE_ITEMS */
  firstIndex: number;
}

const genderOf = (src: string): 'M' | 'W' | null => {
  const match = /\.(M|W)-v\d+\.jpe?g$/i.exec(src);
  return match ? (match[1].toUpperCase() as 'M' | 'W') : null;
};

export const CRATE_ITEMS: CrateItem[] = TEST_BUILD_FOLDERS.flatMap((folder, categoryIndex) =>
  folder.photos.map((photo, page) => ({
    index: 0,
    categoryIndex,
    categoryId: folder.id,
    categoryName: folder.name,
    page,
    gender: genderOf(photo.src),
    photo,
  }))
).map((item, index) => ({ ...item, index }));

export const CRATE_CATEGORIES: CrateCategory[] = TEST_BUILD_FOLDERS.map((folder, categoryIndex) => ({
  id: folder.id,
  name: folder.name,
  firstIndex: CRATE_ITEMS.findIndex((item) => item.categoryIndex === categoryIndex),
}));

export const formatPage = (page: number) => `${String(page).padStart(2, '0')}p`;

export const GENDER_LABEL = { M: 'MEN', W: 'WOMEN' } as const;

/** Crate order (indices into CRATE_ITEMS) with one category regrouped: covers, then men, then women */
export function orderWithCategorySorted(categoryIndex: number | null): number[] {
  const natural = CRATE_ITEMS.map((item) => item.index);
  if (categoryIndex === null) return natural;
  const inCategory = CRATE_ITEMS.filter((item) => item.categoryIndex === categoryIndex);
  const rank = (item: CrateItem) => (item.gender === null ? 0 : item.gender === 'M' ? 1 : 2);
  const sorted = [...inCategory].sort((a, b) => rank(a) - rank(b) || a.index - b.index);
  const start = inCategory[0].index;
  return [...natural.slice(0, start), ...sorted.map((item) => item.index), ...natural.slice(start + sorted.length)];
}

/** Whether a category has both men's and women's spreads, so regrouping means something */
export const canSortCategory = (categoryIndex: number) => {
  const genders = new Set(CRATE_ITEMS.filter((i) => i.categoryIndex === categoryIndex).map((i) => i.gender));
  return genders.has('M') && genders.has('W');
};
