import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';

// The record-crate lookbook and the integrated Socks showcase tab
const CrateApp = lazy(() => import('./crate/CrateApp'));
const SocksTab = lazy(() => import('./socks/SocksTab'));

type AppTab = 'crate' | 'socks';

const readInitialTab = (): AppTab => (window.location.hash === '#socks' ? 'socks' : 'crate');

export const App: React.FC = () => {
  const [tab, setTab] = useState<AppTab>(readInitialTab);

  useEffect(() => {
    const onHash = () => setTab(readInitialTab());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const openSocks = useCallback(() => {
    setTab('socks');
    if (window.location.hash !== '#socks') {
      window.history.pushState(null, '', '#socks');
    }
  }, []);

  const returnToCrate = useCallback(() => {
    setTab('crate');
    if (window.location.hash === '#socks') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  return (
    <Suspense fallback={null}>
      {tab === 'socks' ? (
        <SocksTab onReturnToCrate={returnToCrate} />
      ) : (
        <CrateApp onOpenSocks={openSocks} />
      )}
    </Suspense>
  );
};

export default App;
