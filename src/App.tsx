import React, { lazy, Suspense } from 'react';
import { TEST_BUILD_FOLDERS } from './data/testBuildFolders';
import { TestBuildFolderApp } from './components/TestBuildFolderApp';

// Only downloaded for ?legacy=1
const LegacyApp = lazy(async () => {
  const [{ FolderStackApp }, { FOLDERS }] = await Promise.all([
    import('./components/FolderStackApp'),
    import('./data/binders'),
  ]);
  return { default: () => <FolderStackApp folders={FOLDERS} /> };
});

export const App: React.FC = () => {
  const isLegacy =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('legacy') === '1';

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
