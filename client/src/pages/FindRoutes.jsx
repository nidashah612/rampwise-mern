import { useCallback, useState } from 'react';
import { api, qs, DEFAULT_NEEDS } from '../api.js';
import { useBuildings } from '../hooks.js';
import Field from '../components/Field.jsx';
import BuildingSelect from '../components/BuildingSelect.jsx';
import NeedsFields from '../components/NeedsFields.jsx';
import RouteCard from '../components/RouteCard.jsx';
import Status from '../components/Status.jsx';

export default function FindRoutes() {
  const b = useBuildings();
  const [trip, setTrip] = useState({ from: '', to: '', sort: 'fastest' });
  const [needs, setNeeds] = useState(DEFAULT_NEEDS);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState({ kind: 'idle' });
  const [lastQuery, setLastQuery] = useState('');

  const load = useCallback(async (query, message) => {
    setResult((r) => ({ ...r, kind: 'loading' }));
    try {
      const d = await api(`/routes?${query}`);
      setLastQuery(query);
      setResult({
        kind: d.count ? 'success' : 'empty',
        routes: d.routes,
        message: message || `${d.count} route${d.count === 1 ? '' : 's'} found.`,
      });
    } catch (e) {
      setErrors(e.fields || {});
      setResult({ kind: 'error', message: e.message, retry: () => load(query) });
    }
  }, []);

  function submit(e) {
    e.preventDefault();
    const quick = {};
    if (!trip.from) quick.from = 'Choose where you are.';
    if (!trip.to) quick.to = 'Choose where you want to go.';
    else if (trip.from === trip.to) quick.to = 'Start and destination must be different.';
    setErrors(quick);
    if (Object.keys(quick).length) return;
    load(qs({ ...trip, ...needs }));
  }

  return (
    <div className="layout">
      <aside className="panel">
        <h2>Find a route</h2>
        {b.status === 'error' && <Status kind="error" message={b.error} onRetry={b.reload} />}
        <form onSubmit={submit} noValidate>
          <Field label="From" error={errors.from}>
            <BuildingSelect buildings={b.buildings} value={trip.from} onChange={(v) => setTrip({ ...trip, from: v })}
              disabled={b.status === 'loading'} placeholder={b.status === 'loading' ? 'Loading buildings…' : 'Choose a building'} />
          </Field>
          <Field label="To" error={errors.to}>
            <BuildingSelect buildings={b.buildings} value={trip.to} onChange={(v) => setTrip({ ...trip, to: v })}
              disabled={b.status === 'loading'} />
          </Field>
          <NeedsFields value={needs} onChange={setNeeds} errors={errors} />
          <Field label="Sort by" error={errors.sort}>
            <select value={trip.sort} onChange={(e) => setTrip({ ...trip, sort: e.target.value })}>
              <option value="fastest">Fastest</option>
              <option value="accessible">Most accessible</option>
            </select>
          </Field>
          <button className="btn btn-primary btn-block" type="submit" disabled={result.kind === 'loading'}>Find routes</button>
        </form>
      </aside>

      <section className="results" aria-labelledby="results-title">
        <h2 id="results-title">Routes</h2>
        {result.kind === 'idle' && <Status kind="info" message="Choose a start and destination to see matching routes." />}
        {result.kind === 'loading' && <Status kind="loading" message="Finding routes…" />}
        {result.kind === 'error' && <Status kind="error" message={result.message} onRetry={result.retry} />}
        {result.kind === 'empty' && <Status kind="info" message="No routes match these needs. Try turning off a filter or raising the maximum distance — or try the Trip planner, which can combine several routes." />}
        {result.kind === 'success' && (
          <>
            <Status kind="success" message={result.message} />
            <div className="cards">
              {result.routes.map((r) => (
                <RouteCard key={r.id} route={r} buildings={b.buildings} onChanged={(msg) => load(lastQuery, msg)} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
