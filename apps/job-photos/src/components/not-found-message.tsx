/**
 * The 404 copy, shared by `app/not-found.tsx` (URLs that match no route, wrapped in the shell
 * without the other-tools panel) and the content-only `not-found.tsx` files inside segments that
 * already have a shell (`(tool)/`, `j/`), so the copy never drifts.
 */
export function NotFoundMessage() {
  return (
    <section className="space-y-3 py-10 text-center">
      <h1 className="text-2xl font-semibold">This page is not here</h1>
      <p className="text-muted">
        Check the link for typos, or ask whoever sent it to send it again.
      </p>
    </section>
  );
}
