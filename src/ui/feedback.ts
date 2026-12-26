// Optional haptics and sound. Both are no-ops where unsupported (iOS Safari has no vibration API).
import type { Prefs } from '../store/appState'

let audio: AudioContext | undefined

export function feedback(prefs: Prefs, kind: 'mark' | 'score' | 'close' | 'win' | 'deny') {
  if (prefs.haptics) {
    const pattern = { mark: 10, score: 18, close: [14, 40, 14], win: [30, 60, 30, 60, 60], deny: 35 }[kind]
    try {
      navigator.vibrate?.(pattern)
    } catch {
      /* not allowed */
    }
  }
  if (!prefs.sound) return
  try {
    audio ??= new AudioContext()
    void audio.resume()
    const notes = { mark: [320], score: [520], close: [420, 630], win: [392, 494, 587, 784], deny: [140] }[kind]
    notes.forEach((freq, i) => {
      const at = audio!.currentTime + i * 0.09
      const osc = audio!.createOscillator()
      const gain = audio!.createGain()
      osc.type = 'triangle'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.12, at)
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.14)
      osc.connect(gain).connect(audio!.destination)
      osc.start(at)
      osc.stop(at + 0.15)
    })
  } catch {
    /* no audio */
  }
}
