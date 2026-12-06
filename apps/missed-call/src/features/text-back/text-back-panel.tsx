'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';

import { formatUsPhone, isUsDomesticPhone, normalizeUsPhone } from '@speedy/lib/phone';
import { Input } from '@speedy/ui/input';
import { TextFromPhone } from '@speedy/ui/text-from-phone';

import { pickTemplate, type TemplateSource } from '../missed-calls/pick-template';

const RECENT_KEY = 'missed-call:recent';
const MAX_RECENT = 10;

interface Recent {
  number: string;
  at: string;
}

const CHANGED = 'missed-call:recent-changed';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(RECENT_KEY);
  } catch {
    return null;
  }
}

function parseRecent(raw: string | null): Recent[] {
  try {
    return raw ? (JSON.parse(raw) as Recent[]).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

/**
 * The main screen once setup is saved: type the number you missed (or paste it from Recents),
 * tap "Text them back", and Messages opens on the owner's phone with the text ready. It goes from
 * the owner's own number; nothing is sent by us. The last few numbers stay on this phone only.
 */
export function TextBackPanel({
  line,
  onTextBack,
}: {
  line: TemplateSource;
  /** Called after the owner opens Messages (or copies the text) for a caller. */
  onTextBack?: () => void;
}) {
  const [input, setInput] = useState('');
  // The server has no localStorage, so it renders an empty list and the phone fills it in.
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const recent = useMemo(() => parseRecent(raw), [raw]);

  const number = normalizeUsPhone(input);
  const valid = number !== null && isUsDomesticPhone(number);
  const body = pickTemplate(line, new Date());

  function remember(n: string) {
    const next = [
      { number: n, at: new Date().toISOString() },
      ...recent.filter((r) => r.number !== n),
    ].slice(0, MAX_RECENT);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGED));
    } catch {
      // Private mode: the list just won't show.
    }
    onTextBack?.();
  }

  return (
    <section
      aria-labelledby="text-back"
      className="space-y-4 rounded-brand border border-primary bg-surface p-4"
      data-testid="text-back-panel"
    >
      <div className="space-y-1">
        <h2 id="text-back" className="text-xl font-semibold">
          Text back a missed call
        </h2>
        <p className="text-sm text-muted">
          Copy the number from your Recents, paste it here and tap the button. Messages opens with
          your text ready, from your own number.
        </p>
      </div>
      <Input
        id="caller"
        label="Number you missed"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="(239) 555-0123"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        error={input.trim() && !valid ? 'Enter a 10-digit US number.' : undefined}
      />
      {valid && number ? (
        <TextFromPhone
          body={body}
          to={number}
          label={`Text ${formatUsPhone(number)} back`}
          onUse={() => remember(number)}
          fullWidth
        />
      ) : null}
      {recent.length > 0 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-ink">Texted back from this phone</h3>
          <ul className="space-y-2" aria-label="Texted back">
            {recent.map((r) => (
              <li
                key={r.number}
                className="flex flex-wrap items-center justify-between gap-2 rounded-brand border border-border px-3 py-2"
              >
                <span className="text-sm text-ink">
                  {formatUsPhone(r.number)}{' '}
                  <span className="text-muted">
                    {new Date(r.at).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </span>
                <TextFromPhone body={body} to={r.number} label="Text again" variant="secondary" />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
