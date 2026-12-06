import { NotFoundMessage } from '@/components/not-found-message';
import { ToolShell } from '@/components/tool-shell';

/**
 * URLs that match no route. Renders under the root layout, which has no shell, so it adds the
 * shell itself, without the other-tools panel. A notFound() inside a segment that has its own
 * shell is caught by that segment's not-found.tsx instead, so the frame is never doubled.
 */
export default function NotFound() {
  return (
    <ToolShell>
      <NotFoundMessage />
    </ToolShell>
  );
}
