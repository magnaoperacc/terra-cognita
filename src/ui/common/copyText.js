/**
 * Copy `text` exactly. Prefer the clipboard API, then a hidden textarea.
 * `env` is the browser global in the app; tests pass a stand-in.
 */
export async function copyText(text, env = globalThis) {
  const value = String(text ?? '');
  const write = env.navigator?.clipboard?.writeText;
  if (typeof write === 'function') {
    try {
      await write.call(env.navigator.clipboard, value);
      return true;
    } catch {
      // The clipboard API is missing permission or a user gesture; try the fallback.
    }
  }
  return fallbackCopy(value, env.document);
}

function fallbackCopy(value, document) {
  if (!document?.body || typeof document.createElement !== 'function' || typeof document.execCommand !== 'function') return false;
  const area = document.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  area.setSelectionRange?.(0, value.length);
  let ok = false;
  try { ok = document.execCommand('copy') === true; } catch { ok = false; }
  document.body.removeChild(area);
  return ok;
}
