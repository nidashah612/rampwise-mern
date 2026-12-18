import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Badges from './Badges.jsx';
import Field from './Field.jsx';
import RouteForm, { toForm } from './RouteForm.jsx';

// One route, with the actions the server says this user may take.
export default function RouteCard({ route, buildings, onChanged }) {
  const { user } = useAuth();
  const [mode, setMode] = useState('view'); // view | report | edit
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const closed = route.status === 'closed';

  async function run(request, message) {
    setBusy(true); setError('');
    try {
      await request();
      setMode('view'); setReason('');
      onChanged?.(message);
    } catch (e) {
      setError(e.fields?.reason || e.message);
    } finally {
      setBusy(false);
    }
  }

  const report = (e) => {
    e.preventDefault();
    run(() => api(`/routes/${route.id}/closure`, { method: 'POST', body: { reason } }), 'Route reported as closed.');
  };
  const reopen = () => run(() => api(`/routes/${route.id}/closure`, { method: 'DELETE' }), 'Route reopened.');
  const remove = () => {
    if (window.confirm(`Delete the route from ${route.from.name} to ${route.to.name}?`)) {
      run(() => api(`/routes/${route.id}`, { method: 'DELETE' }), 'Route deleted.');
    }
  };

  if (mode === 'edit') {
    return (
      <article className="card">
        <h3>Edit route</h3>
        <RouteForm buildings={buildings} initial={toForm(route)} submitLabel="Save changes"
          onCancel={() => setMode('view')}
          onSubmit={async (body) => { await api(`/routes/${route.id}`, { method: 'PUT', body }); setMode('view'); onChanged?.('Route updated.'); }} />
      </article>
    );
  }

  return (
    <article className={`card${closed ? ' card-closed' : ''}`}>
      <h3>{route.from.name} <span aria-hidden="true">→</span><span className="sr-only"> to </span> {route.to.name}</h3>
      <p className="meta">
        {route.distanceM} m · about <strong>{route.minutes} min</strong>
        {route.mine && <span className="tag">Your route</span>}
        {route.seeded && <span className="tag">Sample</span>}
      </p>
      <Badges route={route} />
      {closed && (
        <p className="closed-note"><strong>Closed:</strong> {route.closure?.reason}</p>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}

      {mode === 'report' ? (
        <form onSubmit={report} className="report-form" noValidate>
          <Field label="What is blocking this route?" hint="10 to 200 characters">
            <textarea rows="2" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="actions">
            <button className="btn btn-danger" type="submit" disabled={busy}>Report closed</button>
            <button className="btn" type="button" onClick={() => setMode('view')}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="actions">
          {user && !closed && <button className="btn" type="button" onClick={() => setMode('report')}>Report blocked</button>}
          {route.canReopen && <button className="btn" type="button" onClick={reopen} disabled={busy}>Reopen</button>}
          {route.canEdit && buildings && <button className="btn" type="button" onClick={() => setMode('edit')}>Edit</button>}
          {route.canEdit && <button className="btn btn-danger" type="button" onClick={remove} disabled={busy}>Delete</button>}
          {!user && <p className="hint">Log in to report a blocked route.</p>}
        </div>
      )}
    </article>
  );
}
