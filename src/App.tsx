import React, { lazy, Suspense } from 'react';
import { TEST_BUILD_FOLDERS } from './data/testBuildFolders';
import { TestBuildFolderApp } from './components/TestBuildFolderApp';

// The record-crate lookbook: the home page
const CrateApp = lazy(() => import('./crate/CrateApp'));

// Only downloaded for ?legacy=1
const LegacyApp = lazy(async () => {
  const [{ FolderStackApp }, { FOLDERS }] = await Promise.all([
    import('./components/FolderStackApp'),
    import('./data/binders'),
  ]);
  return { default: () => <FolderStackApp folders={FOLDERS} /> };
});

export const App: React.FC = () => {
  const query = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const isLegacy = query?.get('legacy') === '1';

  if (isLegacy) {
    return (
      <Suspense fallback={null}>
        <LegacyApp />
      </Suspense>
    );
  }

  // The previous folder lookbook stays reachable at ?view=folder
  if (query?.get('view') === 'folder') return <TestBuildFolderApp folders={TEST_BUILD_FOLDERS} />;

  return (
    <Suspense fallback={null}>
      <CrateApp />
    </Suspense>
  );
};

export default App;
