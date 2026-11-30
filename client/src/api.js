import { useCallback, useEffect, useState } from "react";

// Send a request to the server. The browser sends the login cookie by itself.
export async function api(url, method = "GET", body) {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

// Load data from an address, and load it again with reload(). A null address loads nothing.
export function useLoad(url) {
  const [state, setState] = useState({ data: null, error: false });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!url) return;
    let ignore = false;
    api(url)
      .then(({ ok, data }) => {
        if (!ignore) setState(ok ? { data, error: false } : { data: null, error: true });
      })
      .catch(() => {
        if (!ignore) setState({ data: null, error: true });
      });
    return () => {
      ignore = true;
    };
  }, [url, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { ...state, reload };
}