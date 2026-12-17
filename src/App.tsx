import React, { lazy, Suspense } from 'react';

// The record-crate lookbook
const CrateApp = lazy(() => import('./crate/CrateApp'));

export const App: React.FC = () => (
  <Suspense fallback={null}>
    <CrateApp />
  </Suspense>
);

export default App;
