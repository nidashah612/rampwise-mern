// Summary view: accessibility overview with a filter.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Check } from '../components/Field.jsx';
import RouteCard from '../components/RouteCard.jsx';
import Status from '../components/Status.jsx';

export default function Summary() {
  const [state, setState] = useState({ kind: 'loading' });
  const [gapsOnly, setGapsOnly] = useState(false);

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      setState({ kind: 'success', data: await api('/stats') });
    } catch (e) {
      setState({ kind: 'error', message: e.message });
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (state.kind === 'loading') return <Status kind="loading" message="Loading campus summary…" />;
  if (state.kind === 'error') return <Status kind="error" message={state.message} onRetry={load} />;

  const { totals, buildings, closedRoutes } = state.data;
  const shown = gapsOnly ? buildings.filter((x) => x.stepFreeConnections === 0) : buildings;
  const pct = totals.total ? Math.round((totals.stepFree / totals.total) * 100) : 0;

  return (
    <div className="stack">
      <h2>Campus accessibility summary</h2>
      <div className="summary-tiles">
        <div className="tile"><span className="tile-num">{totals.open}</span> open routes</div>
        <div className="tile"><span className="tile-num">{totals.closed}</span> closed now</div>
        <div className="tile"><span className="tile-num">{pct}%</span> step-free</div>
        <div className="tile"><span className="tile-num">{totals.reportsThisWeek}</span> reports this week</div>
      </div>

      <section aria-labelledby="bld-title">
        <div className="row-between">
          <h3 id="bld-title">Buildings</h3>
          <Check label="Only buildings with no step-free connection" checked={gapsOnly} onChange={setGapsOnly} />
        </div>
        {shown.length === 0 ? <Status kind="success" message="Every building has at least one open step-free connection." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">Building</th><th scope="col">Open connections</th><th scope="col">Step-free</th></tr></thead>
              <tbody>
                {shown.map((x) => (
                  <tr key={x.id}>
                    <th scope="row">{x.name}</th>
                    <td>{x.openConnections}</td>
                    <td>{x.stepFreeConnections === 0 ? <span className="badge badge-warn">None</span> : x.stepFreeConnections}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="closed-title">
        <h3 id="closed-title">Closed right now</h3>
        {closedRoutes.length === 0 ? <Status kind="success" message="No routes are closed." /> : (
          <div className="cards">{closedRoutes.map((r) => <RouteCard key={r.id} route={r} onChanged={load} />)}</div>
        )}
      </section>
    </div>
  );
}
