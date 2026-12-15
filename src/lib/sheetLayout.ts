import type { TestBuildFolder } from '../data/testBuildFolders';

export const SHEET_DESIGN_W = 1440;
export const SHEET_DESIGN_H = 1024;
export const SHEET_ASPECT = SHEET_DESIGN_W / SHEET_DESIGN_H;
export const STACK_PEEK_PX = 3.5;

export interface Size {
  width: number;
  height: number;
}

export interface FolderSheetLayout extends Size {
  padTop: number;
  padBottom: number;
  leftMargin: number;
}

/** Maximal 1440:1024 sheet that fits cleanly inside the given folder when it is open */
export function computeFolderSheetLayout(
  stage: Size,
  folders: TestBuildFolder[],
  folderIdx: number
): FolderSheetLayout {
  const folder = folders[folderIdx];
  const tabHeight =
    (stage.width * (folders[0]?.tabHeight ?? 50)) / (folders[0]?.viewBoxWidth ?? 1400);
  const hasQrCodes = folder.photos.some((p) => (p.qrCodes?.length ?? 0) > 0);
  const hasLowerPeekingFolder = folderIdx < folders.length - 1;
  const stackTopAllowance = Math.ceil((folder.photos.length - 1) * STACK_PEEK_PX);

  const padX = hasQrCodes
    ? Math.max(44, Math.round(stage.width * 0.1))
    : Math.max(6, Math.round(stage.width * 0.015));
  const padTop = stackTopAllowance + Math.max(6, Math.round(stage.height * 0.018));
  const padBottom =
    (hasLowerPeekingFolder ? tabHeight : 0) + Math.max(6, Math.round(stage.height * 0.018));

  const availW = Math.max(80, stage.width - padX * 2);
  const availH = Math.max(
    60,
    stage.height - folderIdx * tabHeight - tabHeight - padTop - padBottom
  );

  let width = availW;
  let height = width / SHEET_ASPECT;
  if (height > availH) {
    height = availH;
    width = height * SHEET_ASPECT;
  }

  const roundedWidth = Math.round(width);
  return {
    width: roundedWidth,
    height: Math.round(height),
    padTop,
    padBottom,
    leftMargin: Math.max(0, (stage.width - roundedWidth) / 2),
  };
}

/** Edge-to-edge 1440:1024 sheet for presentation mode */
export function computePresentationSheet(viewport: Size): Size {
  let width = viewport.width;
  let height = width / SHEET_ASPECT;
  if (height > viewport.height) {
    height = viewport.height;
    width = height * SHEET_ASPECT;
  }
  return {
    width: Math.max(1, Math.round(width)),
    height: Math.max(1, Math.round(height)),
  };
}
