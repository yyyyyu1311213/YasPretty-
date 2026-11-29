import { LEGACY_CONFIG_KEYS, TASK_STATE_KEY, MESSAGES_KEY, PROFILE_KEY, LEGACY_MESSAGES_KEY, LEGACY_PROFILE_KEY } from './storageKeys'

// Keep the existing scope: only the two obsolete browser credential records.
export function clearLegacyCredentials() {
  LEGACY_CONFIG_KEYS.forEach((key) => localStorage.removeItem(key))
}

export function clearAssistantTaskState() {
  localStorage.removeItem(TASK_STATE_KEY)
}

export function clearAssistantConversation() {
  ;[TASK_STATE_KEY, MESSAGES_KEY, PROFILE_KEY, LEGACY_MESSAGES_KEY, LEGACY_PROFILE_KEY].forEach((key) => localStorage.removeItem(key))
}
