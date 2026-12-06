import type { ReactNode } from 'react';

import { NaplesFooter } from '@speedy/ui/naples-footer';
import { OtherToolsPanel } from '@speedy/ui/other-tools-panel';
import { AppShell } from '@speedy/ui/shell';

import { tool } from '../../tool.config';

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
      aside={withOtherTools ? <OtherToolsPanel currentSlug={tool.slug} /> : undefined}
      footer={<NaplesFooter currentSlug={tool.slug} />}
    >
      {children}
    </AppShell>
  );
}
