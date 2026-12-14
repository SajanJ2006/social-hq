import { useRef, useState } from 'react';

// Keep Sajan's confirmation dialog; do not remove a row until the API confirms.
export default function useDeletion(remove, onDeleted) {
  const [target, setTarget] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  function open(value) {
    if (inFlight.current) return;
    setError('');
    setTarget(value);
  }
  function close() {
    if (!inFlight.current) setTarget(null);
  }
  async function confirm() {
    if (!target || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      await remove(target);
      onDeleted(target);
      setTarget(null);
    } catch (failure) {
      setError(failure.message || 'Deletion failed. Reload the page to check the current record before trying again.');
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  return { target, open, close, confirm, pending, error };
}
