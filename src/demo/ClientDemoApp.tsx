import { useMemo, useState } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { CoverPage } from './CoverPage';
import { DemoWidget } from './DemoWidget';
import { CLIENT_COVER, CLIENT_VIEW, clientRoute } from './clientRoute';
import { getMyDemo, makeImageRefresher, type Demo } from '../utils/demoApi';

async function loadMine(): Promise<Demo> {
  const d = await getMyDemo();
  if (!d) throw new Error('Demo not available');
  return d;
}

export default function ClientDemoApp({ initialDemo }: { initialDemo: Demo }) {
  const [demo, setDemo] = useState<Demo>(initialDemo);
  const navigate = useNavigate();
  const location = useLocation();
  const refresh = useMemo(() => {
    const once = makeImageRefresher(loadMine);
    return async () => {
      const next = await once();
      if (next) setDemo(next);
      return next;
    };
  }, []);

  return (
    <Routes>
      <Route path={CLIENT_COVER} element={<CoverPage demo={demo} onOpenDemo={() => navigate(CLIENT_VIEW)} />} />
      <Route
        path={CLIENT_VIEW}
        element={<DemoWidget demo={demo} onBack={() => navigate(CLIENT_COVER)} onRefresh={refresh} />}
      />
      <Route path="*" element={<Navigate to={clientRoute(location.pathname)} replace />} />
    </Routes>
  );
}
