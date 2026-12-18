export default function BuildingSelect({ buildings, value, onChange, placeholder = 'Choose a building', ...rest }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
      <option value="">{placeholder}</option>
      {buildings.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
    </select>
  );
}
