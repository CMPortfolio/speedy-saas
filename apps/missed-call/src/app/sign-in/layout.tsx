import type { ReactNode } from 'react';

import { ToolShell } from '@/components/tool-shell';

/** Sign-in is one job: finish signing in. No other-tools panel to pull the owner away. */
export default function SignInLayout({ children }: { children: ReactNode }) {
  return <ToolShell>{children}</ToolShell>;
}
