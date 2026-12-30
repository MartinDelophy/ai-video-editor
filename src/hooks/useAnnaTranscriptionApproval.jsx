import { useCallback, useEffect, useRef, useState } from "react";
import { AnnaTranscriptionApproval } from "../components/AnnaTranscriptionApproval.jsx";

// Agent tool calls don't pass through the caption panel's explicit Generate button.
// Approval is per request and never persisted or taken from tool arguments.
export function useAnnaTranscriptionApproval(language) {
  const pending = useRef(null);
  const [request, setRequest] = useState(null);
  useEffect(() => () => pending.current?.finish(false, true), []);
  const confirmTranscription = useCallback(({ name, duration, signal }) => {
    if (pending.current || signal?.aborted || !Number.isFinite(duration) || duration <= 0) return Promise.resolve(false);
    return new Promise(resolve => {
      const abort = () => finish(false);
      function finish(approved, unmounting = false) {
        if (pending.current?.finish !== finish) return;
        signal?.removeEventListener("abort", abort);
        pending.current = null;
        if (!unmounting) setRequest(null);
        resolve(approved && !signal?.aborted);
      }
      pending.current = { name, duration, finish };
      signal?.addEventListener("abort", abort, { once: true });
      setRequest(pending.current);
    });
  }, []);
  return [confirmTranscription, request ? <AnnaTranscriptionApproval language={language} request={request} /> : null];
}
