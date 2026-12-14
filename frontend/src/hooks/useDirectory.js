import { useEffect, useState } from 'react';

export default function useDirectory(request, load, initial) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    load(request).then(saved => {
      if (active) { setData(saved); setError(''); }
    }).catch(failure => {
      if (active) { setData(initial); setError(failure.message); }
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [request, load, initial, reload]);
  function retry() { setLoading(true); setReload(value => value + 1); }
  return { data, setData, loading, error, retry };
}
