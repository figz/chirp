import { useEffect } from 'react'

/** Keeps the screen awake while `active`, re-acquiring after the app returns to the foreground. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let pending = false
    let stopped = false
    const acquire = async () => {
      if (pending || document.visibilityState !== 'visible' || (lock && !lock.released)) return
      pending = true
      try {
        const next = await navigator.wakeLock.request('screen')
        if (stopped) void next.release()
        else lock = next
      } catch {
        // Low battery or not permitted; try again on the next interaction.
      }
      pending = false
    }
    void acquire()
    document.addEventListener('visibilitychange', acquire)
    document.addEventListener('pointerdown', acquire)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', acquire)
      document.removeEventListener('pointerdown', acquire)
      void lock?.release().catch(() => {})
    }
  }, [active])
}
