import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

let updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;
const listeners = new Set<() => void>();
let currentNeedRefresh = false;
let currentOfflineReady = false;

function notify() {
  listeners.forEach((cb) => cb());
}

function ensureSwRegistered() {
  if (initialized || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  initialized = true;
  try {
    updateFn = registerSW({
      immediate: false,
      onNeedRefresh() {
        currentNeedRefresh = true;
        notify();
      },
      onOfflineReady() {
        currentOfflineReady = true;
        notify();
      },
      onRegisterError() {
        // Safe no-op in restricted iframe contexts
      },
    });
  } catch {
    // Safe fallback when SW APIs are unavailable
  }
}

export function usePWAUpdate() {
  const [needRefresh, setNeedRefresh] = useState(currentNeedRefresh);
  const [offlineReady, setOfflineReady] = useState(currentOfflineReady);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    ensureSwRegistered();
    const sync = () => {
      setNeedRefresh(currentNeedRefresh);
      setOfflineReady(currentOfflineReady);
    };
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const applyUpdate = useCallback(async () => {
    if (!updateFn) {
      window.location.reload();
      return;
    }
    setUpdating(true);
    try {
      await updateFn(true);
    } finally {
      setUpdating(false);
    }
  }, []);

  const dismissUpdate = useCallback(() => {
    currentNeedRefresh = false;
    setNeedRefresh(false);
  }, []);

  const dismissOfflineReady = useCallback(() => {
    currentOfflineReady = false;
    setOfflineReady(false);
  }, []);

  return {
    needRefresh,
    offlineReady,
    updating,
    applyUpdate,
    dismissUpdate,
    dismissOfflineReady,
  };
}
