import { ToolShell } from '@/components/tool-shell';

/**
 * Every 404, including a share link that does not exist. A customer can land here, so it uses
 * the shell without the other-tools panel.
 */
export default function NotFound() {
  return (
    <ToolShell>
      <section className="space-y-3 py-10 text-center">
        <h1 className="text-2xl font-semibold">This page is not here</h1>
        <p className="text-muted">
          Check the link for typos, or ask whoever sent it to send it again.
        </p>
      </section>
    </ToolShell>
  );
}
