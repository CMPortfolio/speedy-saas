import { problemFor, selectSpeedyTools, websiteEntry } from '@speedy/registry/select';
import { TOOLS } from '@speedy/registry/tools';
import type { Tool } from '@speedy/registry/tools';

import { cn } from './cn';

export interface OtherToolsPanelProps {
  /** The registry slug of the tool rendering this, so it never lists itself. */
  currentSlug?: string | undefined;
  /** Override the registry (tests, previews). */
  tools?: readonly Tool[];
  className?: string;
}

const HEADING_ID = 'other-tools-heading';

/**
 * "Is this a problem you face?" followed by every other live Speedy SaaS tool as its one-line
 * problem and a link, plus a link back to Naples AI. Driven by the registry, so a new live tool
 * shows up everywhere. Renders nothing when there is no other live tool. Pass it to
 * `AppShell`'s `aside` slot, on owner screens only (never on a customer-facing page, sign-in or
 * not-found; see `AppShell`), so it sits below the main action.
 */
export function OtherToolsPanel({ currentSlug, tools = TOOLS, className }: OtherToolsPanelProps) {
  const others = selectSpeedyTools(tools, currentSlug);
  if (others.length === 0) return null;

  const site = websiteEntry(tools);

  return (
    <aside
      aria-labelledby={HEADING_ID}
      className={cn('rounded-brand border border-line bg-surface p-5', className)}
    >
      <h2 id={HEADING_ID} className="text-base font-semibold text-ink">
        Is this a problem you face?
      </h2>
      <ul className="mt-3 flex flex-col gap-2">
        {others.map((other) => (
          <li key={other.slug}>
            <a
              href={other.url}
              className="flex min-h-tap flex-col justify-center rounded-brand border border-line px-3 py-2 hover:border-brand"
            >
              <span className="text-sm text-ink">{problemFor(other)}</span>
              <span className="text-sm font-medium text-brand-deep">{other.name}</span>
            </a>
          </li>
        ))}
      </ul>
      <a
        href={site.url}
        className="mt-3 inline-flex min-h-tap items-center text-sm font-medium text-brand-deep underline underline-offset-4"
      >
        More from {site.name}
      </a>
    </aside>
  );
}
