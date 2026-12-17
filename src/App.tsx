import React, { lazy, Suspense } from 'react';
import { TEST_BUILD_FOLDERS } from './data/testBuildFolders';
import { TestBuildFolderApp } from './components/TestBuildFolderApp';

// Record-crate redesign in progress; only downloaded for ?view=crate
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

  // VITE_CRATE_SITE=1 builds the separate preview site, which opens straight on the crate
  if (import.meta.env.VITE_CRATE_SITE === '1' || query?.get('view') === 'crate') {
    return (
      <Suspense fallback={null}>
        <CrateApp />
      </Suspense>
    );
  }

  if (isLegacy) {
    return (
      <Suspense fallback={null}>
        <LegacyApp />
      </Suspense>
    );
  }

  return <TestBuildFolderApp folders={TEST_BUILD_FOLDERS} />;
};

export default App;
