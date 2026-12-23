import { useEffect, useState } from 'react'
import { clearMemory, readMemory, rememberFeedback, rememberPreference, removeMemoryEntry } from './memoryStore'

export function useLocalMemory() {
  const [memory, setMemory] = useState(readMemory)
  const [error, setError] = useState('')
  function run(action) {
    try { setMemory(action()); setError(''); return true }
    catch { setError('未能保存或删除本机记忆。请检查浏览器存储权限后重试，现有内容未被确认修改。'); return false }
  }
  useEffect(() => {
    function refresh() { setMemory(readMemory()) }
    const timer = setInterval(refresh, 15000)
    const expiresAt = Math.min(...[...memory.preferences, ...memory.feedback].map(entry => entry.expiresAt))
    const expiryTimer = Number.isFinite(expiresAt)
      ? setTimeout(refresh, Math.min(2147483647, Math.max(1, expiresAt - Date.now()))) : null
    globalThis.addEventListener?.('storage', refresh)
    globalThis.addEventListener?.('focus', refresh)
    return () => {
      clearInterval(timer)
      clearTimeout(expiryTimer)
      globalThis.removeEventListener?.('storage', refresh)
      globalThis.removeEventListener?.('focus', refresh)
    }
  }, [JSON.stringify(memory)])
  return {
    memory, error,
    rememberPreference: (...args) => run(() => rememberPreference(...args)),
    addFeedback: (...args) => run(() => rememberFeedback(...args)),
    removeEntry: (...args) => run(() => removeMemoryEntry(...args)),
    clear: () => run(clearMemory),
  }
}
