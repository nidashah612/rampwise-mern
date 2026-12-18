import { useState } from 'react';
import Field, { Check } from './Field.jsx';
import BuildingSelect from './BuildingSelect.jsx';
import Status from './Status.jsx';

const EMPTY = { from: '', to: '', distanceM: '', steps: '0', slope: 'flat', hasLift: false, covered: false };

export const toForm = (r) => ({
  from: r.from.id, to: r.to.id, distanceM: String(r.distanceM), steps: String(r.steps),
  slope: r.slope, hasLift: r.hasLift, covered: r.covered,
});

// Used for both "Add a route" and inline editing.
export default function RouteForm({ buildings, initial, onSubmit, onCancel, submitLabel = 'Add route' }) {
  const [form, setForm] = useState(initial || EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    const quick = {};
    if (!form.from) quick.from = 'Choose a starting building.';
    if (!form.to) quick.to = 'Choose a destination building.';
    else if (form.from === form.to) quick.to = 'Start and destination must be different.';
    if (form.distanceM === '') quick.distanceM = 'Enter the distance in metres.';
    if (Object.keys(quick).length) { setErrors(quick); setStatus({ kind: 'error', message: 'Please fix the highlighted fields.' }); return; }

    setBusy(true); setErrors({}); setStatus(null);
    try {
      await onSubmit({ ...form, distanceM: Number(form.distanceM), steps: Number(form.steps || 0) });
      if (!initial) setForm(EMPTY);
      setStatus({ kind: 'success', message: initial ? 'Route updated.' : 'Route added.' });
    } catch (err) {
      setErrors(err.fields || {});
      setStatus({ kind: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="route-form" onSubmit={submit} noValidate>
      <div className="grid-2">
        <Field label="From" error={errors.from}>
          <BuildingSelect buildings={buildings} value={form.from} onChange={(v) => set('from', v)} />
        </Field>
        <Field label="To" error={errors.to}>
          <BuildingSelect buildings={buildings} value={form.to} onChange={(v) => set('to', v)} />
        </Field>
        <Field label="Distance (metres)" hint="10 to 2000" error={errors.distanceM}>
          <input type="number" inputMode="numeric" min="10" max="2000" value={form.distanceM} onChange={(e) => set('distanceM', e.target.value)} />
        </Field>
        <Field label="Number of steps" hint="0 if step-free" error={errors.steps}>
          <input type="number" inputMode="numeric" min="0" max="200" value={form.steps} onChange={(e) => set('steps', e.target.value)} />
        </Field>
        <Field label="Slope" error={errors.slope}>
          <select value={form.slope} onChange={(e) => set('slope', e.target.value)}>
            <option value="flat">Flat</option>
            <option value="gentle">Gentle</option>
            <option value="steep">Steep</option>
          </select>
        </Field>
        <div className="checks">
          <Check label="Has a lift" checked={form.hasLift} onChange={(v) => set('hasLift', v)} />
          <Check label="Covered from rain" checked={form.covered} onChange={(v) => set('covered', v)} />
        </div>
      </div>
      <Status {...(status || {})} />
      <div className="actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button className="btn" type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
