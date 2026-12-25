import { useEffect } from 'react';
import { useAsync } from './useAsync.js';
import { storeApi } from '../services/storeApi.js';

export function useTrackedOrder(id, token, uid) {
  const state = useAsync((signal) => storeApi.order(id, token, signal), [id, token, uid]);
  const { data, reload } = state;
  const active = data?.id === id && !['cancelled', 'delivered'].includes(data.status);
  useEffect(() => {
    if (!active) return;
    const update = () => {
      if (!document.hidden) reload({ silent: true });
    };
    const timer = setInterval(update, 30000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [active, reload, id, uid, token]);
  if (data && (data.id !== id || [401, 403, 404].includes(state.error?.status))) {
    return { ...state, data: null, loading: !state.error };
  }
  return state;
}
