import { useSyncExternalStore } from 'react'
import { load, save, type AppData } from './appState'

const storage = (() => {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
})()

let data = load(storage)
const listeners = new Set<() => void>()

export const getData = () => data

/**
 * Updates apply and persist synchronously, so rapid taps never read stale state
 * and nothing is lost if iOS suspends the tab a moment later.
 */
export function update(change: (d: AppData) => AppData) {
  const next = change(data)
  if (next === data) return
  data = next
  save(storage, data)
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const useData = () => useSyncExternalStore(subscribe, getData)
