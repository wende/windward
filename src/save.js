// Some browsers restrict storage for locally opened files. The session remains playable.
export function readSave(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('windward-' + key)) ?? fallback
  } catch {
    return fallback
  }
}
export function writeSave(key, value) {
  try {
    if (value === null) localStorage.removeItem('windward-' + key)
    else localStorage.setItem('windward-' + key, JSON.stringify(value))
  } catch {
    // The game still holds this progress in memory.
  }
}
