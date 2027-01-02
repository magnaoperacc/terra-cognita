import { useEffect, useRef, useState } from 'react';
import { copyText } from './copyText.js';
import './copyButton.css';

const COPIED_MS = 1500;

const ClipboardIcon = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect x="8" y="3.5" width="10" height="13" rx="1.6" />
    <path d="M8 6.2H6.6A1.6 1.6 0 0 0 5 7.8v11.1A1.6 1.6 0 0 0 6.6 20.5h8.8A1.6 1.6 0 0 0 17 18.9V17.5" />
  </svg>
);

const CheckIcon = (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M5.5 12.5 10 17l8.5-9.5" />
  </svg>
);

/** Clipboard control. Idle: icon only. After a copy: checkmark and “Copied” for 1.5s. */
export function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function onCopy() {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }

  return (
    <span className="copy-control">
      <button type="button" className={`copy-btn${copied ? ' copied' : ''}`} aria-label={label} onClick={onCopy}>
        {copied ? <>{CheckIcon}<span>Copied</span></> : ClipboardIcon}
      </button>
      <span className="copy-live" aria-live="polite">{copied ? 'Copied' : ''}</span>
    </span>
  );
}

/** Show a URL with wrap points after punctuation. Copying still uses the original string. */
function ShownText({ value, as }) {
  if (as !== 'code' || typeof value !== 'string' || !/^https?:\/\//.test(value)) return value;
  return value.split(/([/:.-])/).map((bit, index) => (
    <span key={index}>{bit}{/[/:.-]/.test(bit) ? <wbr /> : null}</span>
  ));
}

/**
 * A `<pre>` or `<code>` block with the copy control in the top-right corner.
 * `text` is copied exactly; children default to that same string.
 */
export function CopyableBlock({ text, children, as = 'pre', className = '' }) {
  const value = text ?? (typeof children === 'string' ? children : '');
  const Tag = as === 'code' ? 'code' : 'pre';
  return (
    <div className={`copyable-block${as === 'code' ? ' copyable-block-code' : ''}${className ? ` ${className}` : ''}`}>
      <Tag className="copyable-block-text">{children ?? <ShownText value={value} as={as} />}</Tag>
      <CopyButton text={value} />
    </div>
  );
}
