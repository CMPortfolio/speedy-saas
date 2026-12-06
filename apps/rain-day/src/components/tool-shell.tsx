import Link from 'next/link';
import type { ReactNode } from 'react';

import { NaplesFooter } from '@speedy/ui/naples-footer';
import { OtherToolsPanel } from '@speedy/ui/other-tools-panel';
import { AppShell } from '@speedy/ui/shell';

import { tool } from '../../tool.config';

const navLink =
  'inline-flex min-h-tap items-center rounded-brand px-2 text-sm font-medium text-ink-2 hover:text-brand-deep';

/** Both links need sign-in; the proxy sends signed-out owners to /sign-in and back. */
function HeaderNav() {
  return (
    <nav aria-label="Your account" className="flex items-center gap-1">
      <Link href="/rain-day" className={navLink}>
        Rain day
      </Link>
      <Link href="/customers" className={navLink}>
        Customers
      </Link>
      <Link href="/settings" className={navLink}>
        Settings
      </Link>
    </nav>
  );
}

/**
 * The tool's page frame. `withOtherTools` adds the "Is this a problem you face?" panel and is
 * set only by the `(tool)` route group, the owner's screens. `sign-in/layout.tsx` and
 * `not-found.tsx` use it without the panel, and so must any screen a customer of the owner
 * opens (see `AppShell`'s `aside`).
 */
export function ToolShell({
  children,
  withOtherTools = false,
}: {
  children: ReactNode;
  withOtherTools?: boolean;
}) {
  return (
    <AppShell
      toolName={tool.name}
      headerRight={<HeaderNav />}
      aside={withOtherTools ? <OtherToolsPanel currentSlug={tool.slug} /> : undefined}
      footer={<NaplesFooter currentSlug={tool.slug} />}
    >
      {children}
    </AppShell>
  );
}
