import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

export function useBuildings() {
  const [state, setState] = useState({ status: 'loading', buildings: [], error: '' });
  const reload = useCallback(() => {
    setState((s) => ({ ...s, status: 'loading' }));
    api('/buildings')
      .then((d) => setState({ status: 'ready', buildings: d.buildings, error: '' }))
      .catch((e) => setState({ status: 'error', buildings: [], error: e.message }));
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}
