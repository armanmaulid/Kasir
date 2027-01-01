'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// const [toast, notify] = useToast(); tampilkan {toast} di halaman, panggil notify('pesan', 'error').
export function useToast(defaultTone = 'ok') {
  const [message, setMessage] = useState(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const notify = useCallback((text, tone = defaultTone) => {
    setMessage({ text, tone });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(null), 3500);
  }, [defaultTone]);

  const toast = message && (
    <div className={`toast ${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'} onClick={() => setMessage(null)}>
      {message.text}
    </div>
  );
  return [toast, notify];
}
