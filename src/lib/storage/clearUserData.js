import { LEGACY_CONFIG_KEYS, TASK_STATE_KEY } from './storageKeys'

// Keep the existing scope: only the two obsolete browser credential records.
export function clearLegacyCredentials() {
  LEGACY_CONFIG_KEYS.forEach((key) => localStorage.removeItem(key))
}

export function clearAssistantTaskState() {
  localStorage.removeItem(TASK_STATE_KEY)
}
