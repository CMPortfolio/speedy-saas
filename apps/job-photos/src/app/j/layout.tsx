import type { ReactNode } from 'react';

import { ToolShell } from '@/components/tool-shell';

/**
 * The customer's share link and PIN gate. A homeowner opens these, not the owner, so the shell
 * has no other-tools panel. Kept as a plain segment, not a route group, so the share page's
 * Open Graph image stays at `/j/[slug]/opengraph-image`.
 */
export default function ShareLayout({ children }: { children: ReactNode }) {
  return <ToolShell>{children}</ToolShell>;
}
