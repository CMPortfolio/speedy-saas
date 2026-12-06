import type { ReactNode } from 'react';

import { NaplesFooter } from '@speedy/ui/naples-footer';
import { OtherToolsPanel } from '@speedy/ui/other-tools-panel';
import { AppShell } from '@speedy/ui/shell';

import { tool } from '../../tool.config';

/**
 * Job Photos' page frame. `withOtherTools` adds the "Is this a problem you face?" panel and is
 * set only by the `(tool)` route group, the owner's screens. The customer's share link
 * (`j/layout.tsx`: the share page and its PIN gate), `sign-in/layout.tsx` and `not-found.tsx` use
 * it without the panel.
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
