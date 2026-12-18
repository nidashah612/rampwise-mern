import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useBuildings } from '../hooks.js';
import RouteForm from '../components/RouteForm.jsx';
import RouteCard from '../components/RouteCard.jsx';
import Status from '../components/Status.jsx';

export default function MyRoutes() {
  const b = useBuildings();
  const [state, setState] = useState({ kind: 'loading', routes: [] });

  const load = useCallback(async (message) => {
    setState((s) => ({ ...s, kind: 'loading' }));
    try {
      const d = await api('/routes/mine');
      setState({ kind: d.count ? 'success' : 'empty', routes: d.routes, message });
    } catch (e) {
      setState({ kind: 'error', routes: [], message: e.message });
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="layout">
      <aside className="panel">
        <h2>Add a route</h2>
        {b.status === 'error' ? <Status kind="error" message={b.error} onRetry={b.reload} /> : (
          <RouteForm buildings={b.buildings} onSubmit={async (body) => { await api('/routes', { method: 'POST', body }); load('Route added.'); }} />
        )}
      </aside>
      <section className="results" aria-labelledby="mine-title">
        <h2 id="mine-title">My routes</h2>
        {state.kind === 'loading' && <Status kind="loading" message="Loading your routes…" />}
        {state.kind === 'error' && <Status kind="error" message={state.message} onRetry={() => load()} />}
        {state.kind === 'empty' && <Status kind="info" message={state.message || 'You have not added any routes yet. Use the form to add your first one.'} />}
        {state.kind === 'success' && (
          <>
            {state.message && <Status kind="success" message={state.message} />}
            <div className="cards">
              {state.routes.map((r) => <RouteCard key={r.id} route={r} buildings={b.buildings} onChanged={load} />)}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
