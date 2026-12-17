import { TEST_BUILD_FOLDERS, type LookbookPhoto } from '../data/testBuildFolders';

/** One record in the crate: a single spread, in the order the stack plays them. */
export interface CrateItem {
  index: number;
  categoryIndex: number;
  categoryId: string;
  categoryName: string;
  /** 0 = category cover, then 01 men, 02 women, ... (data is already ordered that way) */
  page: number;
  photo: LookbookPhoto;
}

export interface CrateCategory {
  id: string;
  name: string;
  /** Index of the category's cover inside CRATE_ITEMS */
  firstIndex: number;
}

export const CRATE_ITEMS: CrateItem[] = TEST_BUILD_FOLDERS.flatMap((folder, categoryIndex) =>
  folder.photos.map((photo, page) => ({
    index: 0,
    categoryIndex,
    categoryId: folder.id,
    categoryName: folder.name,
    page,
    photo,
  }))
).map((item, index) => ({ ...item, index }));

export const CRATE_CATEGORIES: CrateCategory[] = TEST_BUILD_FOLDERS.map((folder, categoryIndex) => ({
  id: folder.id,
  name: folder.name,
  firstIndex: CRATE_ITEMS.findIndex((item) => item.categoryIndex === categoryIndex),
}));

export const formatPage = (page: number) => `${String(page).padStart(2, '0')}p`;
