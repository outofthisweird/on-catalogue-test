import React from 'react';
import { FOLDERS } from './data/binders';
import { FolderStackApp } from './components/FolderStackApp';
import { TEST_BUILD_FOLDERS } from './data/testBuildFolders';
import { TestBuildFolderApp } from './components/TestBuildFolderApp';

export const App: React.FC = () => {
  const isLegacy =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('legacy') === '1';

  if (isLegacy) {
    return <FolderStackApp folders={FOLDERS} />;
  }

  return <TestBuildFolderApp folders={TEST_BUILD_FOLDERS} />;
};

export default App;
