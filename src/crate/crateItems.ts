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

/**
 * Crate order (indices into CRATE_ITEMS). With `grouped`, every category is regrouped in place:
 * its cover first, then the men's looks, then the women's.
 */
export function crateOrder(grouped: boolean): number[] {
  if (!grouped) return CRATE_ITEMS.map((item) => item.index);
  const rank = (item: CrateItem) => (item.gender === null ? 0 : item.gender === 'M' ? 1 : 2);
  return [...CRATE_ITEMS]
    .sort((a, b) => a.categoryIndex - b.categoryIndex || rank(a) - rank(b) || a.index - b.index)
    .map((item) => item.index);
}

/**
 * Gaussian blur levels made at build time (scripts/build-display-images.mjs); 0 is the sharp spread.
 * Each copy is BLUR_WIDTH px wide plus a BLUR_EDGE outline and a transparent margin of BLUR_PADS px on every side, where
 * the paper's edge blurs out. Keep in step with the script.
 */
export const BLUR_LEVELS = 3;
export const BLUR_WIDTH = 1200;
export const BLUR_PADS = [7, 14, 24];
/** Outline baked in around the print, inside the margin */
export const BLUR_EDGE = 1;
/** The pre-blurred copy of a spread at one level (1..BLUR_LEVELS) */
export const blurSrc = (src: string, level: number) =>
  src.replace(/\/assets\/([^/]+\/[^/]+)\.jpe?g$/i, `/assets/display/blur${level}/$1.webp`);

/**
 * Order of the cards in the stack (indices into CRATE_ITEMS). Categories keep their order, but
 * inside each one the spreads are reversed, so the cover stands in front and its pages behind it.
 */
export const STACK_ORDER: number[] = CRATE_CATEGORIES.flatMap((_, ci) =>
  CRATE_ITEMS.filter((item) => item.categoryIndex === ci)
    .map((item) => item.index)
    .reverse()
);
/** The spreads in stack order: card (slot) n of the stack shows STACK_ITEMS[n] */
export const STACK_ITEMS: CrateItem[] = STACK_ORDER.map((i) => CRATE_ITEMS[i]);
/** Stack slot of each spread, by CRATE_ITEMS index */
export const SLOT_OF: number[] = (() => {
  const slots: number[] = [];
  STACK_ORDER.forEach((itemIndex, slot) => {
    slots[itemIndex] = slot;
  });
  return slots;
})();
