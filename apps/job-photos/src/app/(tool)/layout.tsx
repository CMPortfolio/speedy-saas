import type { ReactNode } from 'react';

import { ToolShell } from '@/components/tool-shell';

/** The owner's screens (landing, new job, my jobs): the shell with the other-tools panel. */
export default function ToolLayout({ children }: { children: ReactNode }) {
  return <ToolShell withOtherTools>{children}</ToolShell>;
}
