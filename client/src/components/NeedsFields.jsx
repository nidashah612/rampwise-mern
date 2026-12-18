import Field, { Check } from './Field.jsx';

// Mobility constraints, shared by Find routes and Trip planner.
export default function NeedsFields({ value, onChange, errors = {}, maxLabel = 'Maximum distance (metres)' }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <fieldset className="needs">
      <legend>Your needs</legend>
      <Field label="Walking pace" error={errors.pace}>
        <select value={value.pace} onChange={(e) => set('pace', e.target.value)}>
          <option value="slow">Slow (wheelchair, crutches, stroller)</option>
          <option value="normal">Normal</option>
          <option value="fast">Fast</option>
        </select>
      </Field>
      <Check label="Step-free only (no steps, or a lift)" checked={value.stepFree} onChange={(v) => set('stepFree', v)} />
      <Check label="Covered from rain" checked={value.covered} onChange={(v) => set('covered', v)} />
      <Check label="Avoid steep slopes" checked={value.avoidSteep} onChange={(v) => set('avoidSteep', v)} />
      <Field label={maxLabel} hint="Optional, 10 to 2000" error={errors.maxDistance}>
        <input type="number" inputMode="numeric" min="10" max="2000" value={value.maxDistance}
          onChange={(e) => set('maxDistance', e.target.value)} />
      </Field>
    </fieldset>
  );
}
