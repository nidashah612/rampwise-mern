// Badges always carry text, never colour alone.
export default function Badges({ route }) {
  const items = [];
  if (route.steps === 0) items.push(['ok', 'Step-free']);
  else if (route.hasLift) items.push(['ok', `Lift (avoids ${route.steps} steps)`]);
  else items.push(['warn', `${route.steps} step${route.steps === 1 ? '' : 's'}`]);
  if (route.hasLift && route.steps === 0) items.push(['ok', 'Lift']);
  items.push([route.slope === 'steep' ? 'warn' : 'plain', `${route.slope[0].toUpperCase()}${route.slope.slice(1)} slope`]);
  if (route.covered) items.push(['ok', 'Covered']);
  return (
    <ul className="badges" aria-label="Accessibility">
      {items.map(([kind, text]) => <li key={text} className={`badge badge-${kind}`}>{text}</li>)}
    </ul>
  );
}
