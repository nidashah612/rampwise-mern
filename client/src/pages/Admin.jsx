import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import Field from '../components/Field.jsx';
import Status from '../components/Status.jsx';

export default function Admin() {
  const [action, setAction] = useState('');
  const [log, setLog] = useState({ kind: 'loading', reports: [] });
  const [name, setName] = useState('');
  const [bStatus, setBStatus] = useState(null);
  const [bError, setBError] = useState('');

  const load = useCallback(async () => {
    setLog((l) => ({ ...l, kind: 'loading' }));
    try {
      const d = await api(`/reports${action ? `?action=${action}` : ''}`);
      setLog({ kind: d.count ? 'success' : 'empty', reports: d.reports });
    } catch (e) {
      setLog({ kind: 'error', reports: [], message: e.message });
    }
  }, [action]);
  useEffect(() => { load(); }, [load]);

  async function addBuilding(e) {
    e.preventDefault();
    setBError(''); setBStatus(null);
    try {
      const d = await api('/buildings', { method: 'POST', body: { name } });
      setName('');
      setBStatus({ kind: 'success', message: `${d.building.name} added.` });
    } catch (err) {
      setBError(err.fields?.name || '');
      setBStatus({ kind: 'error', message: err.message });
    }
  }

  return (
    <div className="stack">
      <h2>Administration</h2>
      <section className="panel" aria-labelledby="add-b">
        <h3 id="add-b">Add a building</h3>
        <form onSubmit={addBuilding} className="inline-form" noValidate>
          <Field label="Building name" error={bError}>
            <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <button className="btn btn-primary" type="submit">Add building</button>
        </form>
        <Status {...(bStatus || {})} />
      </section>

      <section aria-labelledby="log-title">
        <div className="row-between">
          <h3 id="log-title">Closure reports</h3>
          <Field label="Show">
            <select value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="">All actions</option>
              <option value="close">Closed</option>
              <option value="reopen">Reopened</option>
            </select>
          </Field>
        </div>
        {log.kind === 'loading' && <Status kind="loading" message="Loading reports…" />}
        {log.kind === 'error' && <Status kind="error" message={log.message} onRetry={load} />}
        {log.kind === 'empty' && <Status kind="info" message="No reports yet." />}
        {log.kind === 'success' && (
          <div className="table-wrap">
            <table>
              <thead><tr><th scope="col">When</th><th scope="col">Action</th><th scope="col">Route</th><th scope="col">Reason</th><th scope="col">By</th></tr></thead>
              <tbody>
                {log.reports.map((r) => (
                  <tr key={r.id}>
                    <td>{new Date(r.createdAt).toLocaleString()}</td>
                    <td>{r.action === 'close' ? 'Closed' : 'Reopened'}</td>
                    <td>{r.route ? `${r.route.from.name} → ${r.route.to.name}` : 'Deleted route'}</td>
                    <td>{r.reason || '—'}</td>
                    <td>{r.user ? r.user.name : 'System'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
