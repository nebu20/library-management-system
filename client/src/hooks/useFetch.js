import { useEffect, useState } from 'react';

/**
 * Minimal data-fetching hook with loading / error / data states.
 *
 * @param {() => Promise<any>} fetcher  function that returns a promise
 * @param {Array} deps            refetch whenever these change
 */
export default function useFetch(fetcher, deps) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetcher()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Something went wrong.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Prevent setting state after the effect re-ran or unmounted.
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, loading, error };
}
