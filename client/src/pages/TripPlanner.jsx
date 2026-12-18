// NEW FEATURE: plan a trip across several route segments, optionally via a stop.
import { useState } from 'react';
import { api, qs, DEFAULT_NEEDS } from '../api.js';
import { useBuildings } from '../hooks.js';
import Field from '../components/Field.jsx';
import BuildingSelect from '../components/BuildingSelect.jsx';
import NeedsFields from '../components/NeedsFields.jsx';
import Badges from '../components/Badges.jsx';
import Status from '../components/Status.jsx';

export default function TripPlanner() {
  const b = useBuildings();
  const [stops, setStops] = useState({ from: '', via: '', to: '' });
  const [needs, setNeeds] = useState(DEFAULT_NEEDS);
  const [errors, setErrors] = useState({});
  const [result, setResult] = useState({ kind: 'idle' });

  async function plan(e) {
    e?.preventDefault();
    const quick = {};
    if (!stops.from) quick.from = 'Choose where you are.';
    if (!stops.to) quick.to = 'Choose where you want to go.';
    else if (stops.from === stops.to) quick.to = 'Start and destination must be different.';
    if (stops.via && (stops.via === stops.from || stops.via === stops.to)) quick.via = 'The stop must be a different building.';
    setErrors(quick);
    if (Object.keys(quick).length) return;

    setResult({ kind: 'loading' });
    try {
      const d = await api(`/trips?${qs({ ...stops, ...needs })}`);
      setResult(d.trip ? { kind: 'success', trip: d.trip } : { kind: 'empty', message: d.message });
    } catch (err) {
      setErrors(err.fields || {});
      setResult({ kind: 'error', message: err.message });
    }
  }

  const t = result.trip;
  return (
    <div className="layout">
      <aside className="panel">
        <h2>Trip planner</h2>
        <p className="hint">Combines open routes, so you can reach buildings with no direct route or stop somewhere on the way.</p>
        {b.status === 'error' && <Status kind="error" message={b.error} onRetry={b.reload} />}
        <form onSubmit={plan} noValidate>
          <Field label="Start" error={errors.from}>
            <BuildingSelect buildings={b.buildings} value={stops.from} onChange={(v) => setStops({ ...stops, from: v })} />
          </Field>
          <Field label="Stop on the way" hint="Optional" error={errors.via}>
            <BuildingSelect buildings={b.buildings} value={stops.via} placeholder="No stop" onChange={(v) => setStops({ ...stops, via: v })} />
          </Field>
          <Field label="Destination" error={errors.to}>
            <BuildingSelect buildings={b.buildings} value={stops.to} onChange={(v) => setStops({ ...stops, to: v })} />
          </Field>
          <NeedsFields value={needs} onChange={setNeeds} errors={errors} maxLabel="Longest single segment (metres)" />
          <button className="btn btn-primary btn-block" type="submit" disabled={result.kind === 'loading'}>Plan trip</button>
        </form>
      </aside>

      <section className="results" aria-labelledby="trip-title">
        <h2 id="trip-title">Your trip</h2>
        {result.kind === 'idle' && <Status kind="info" message="Choose a start and destination to plan a trip." />}
        {result.kind === 'loading' && <Status kind="loading" message="Planning your trip…" />}
        {result.kind === 'error' && <Status kind="error" message={result.message} onRetry={() => plan()} />}
        {result.kind === 'empty' && <Status kind="info" message={`${result.message} Try relaxing one of your needs.`} />}
        {result.kind === 'success' && (
          <>
            <Status kind="success" message={`Trip found: ${t.legs.length} segment${t.legs.length === 1 ? '' : 's'}, about ${t.totalMinutes} min.`} />
            <div className="summary-tiles">
              <div className="tile"><span className="tile-num">{t.totalMinutes}</span> min</div>
              <div className="tile"><span className="tile-num">{t.totalDistanceM}</span> m</div>
              <div className="tile">{t.stepFreeAllTheWay ? 'Step-free all the way' : 'Includes steps'}</div>
            </div>
            <ol className="legs">
              {t.legs.map((leg, i) => (
                <li key={`${leg.routeId}-${i}`} className="card">
                  <h3>{leg.from.name} <span aria-hidden="true">→</span><span className="sr-only"> to </span> {leg.to.name}</h3>
                  <p className="meta">{leg.distanceM} m · about <strong>{leg.minutes} min</strong></p>
                  <Badges route={leg} />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
    </div>
  );
}
