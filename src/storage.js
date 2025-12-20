const CUSTOM_CONFIG_KEY = 'therapyTimerCustomConfig'

export const DEFAULT_CUSTOM_CONFIG = {
  name: 'Eigene Intervalle',
  description: 'Passe Halte-, Pausenzeit und Sätze individuell an.',
  workDuration: 30,
  restDuration: 20,
  sets: 4,
  notes: ''
}

const canUseStorage = () => typeof window !== 'undefined' && 'localStorage' in window

export const loadCustomConfig = () => {
  if (!canUseStorage()) return DEFAULT_CUSTOM_CONFIG

  try {
    const raw = window.localStorage.getItem(CUSTOM_CONFIG_KEY)
    if (!raw) return DEFAULT_CUSTOM_CONFIG
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULT_CUSTOM_CONFIG,
      ...parsed
    }
  } catch {
    return DEFAULT_CUSTOM_CONFIG
  }
}

export const saveCustomConfig = (config) => {
  if (!canUseStorage()) return
  try {
    window.localStorage.setItem(CUSTOM_CONFIG_KEY, JSON.stringify(config))
  } catch {
    // ignore storage errors (quota/permission)
  }
}
