import type { ReactNode } from 'react';

import { cn } from './cn';
import { NaplesMark } from './naples-mark';

export interface AppShellProps {
  /** The tool's name, shown in the header next to the Naples AI mark and linked to its home. */
  toolName: ReactNode;
  /** Where the tool name links to. Defaults to `/`. */
  homeHref?: string;
  /** App navigation or a sign-in link. On a phone it wraps to its own row under the logo. */
  headerRight?: ReactNode;
  children: ReactNode;
  /**
   * Optional content after `main`, usually `<OtherToolsPanel currentSlug="..." />`. It sits
   * below the main action in the same centred phone-width column as `main` and the header, at
   * every screen width, so nothing shifts sideways on a wide screen.
   *
   * Rule: pass `aside` only on screens the OWNER uses inside the tool. Never on screens a
   * customer of the owner opens (for example Job Photos' `/j/[slug]` share page and its PIN
   * gate), on sign-in, or on not-found pages. Apps do this with a `(tool)` route group whose
   * layout passes `aside`, a layout without it on each other top-level segment (`j/`, `sign-in/`)
   * and in the root `not-found.tsx`, and a root layout that holds only html, body and fonts.
   * Render `AppShell` once per page: a segment whose layout already has the shell gets its own
   * content-only `not-found.tsx`, or a notFound() there nests a second shell inside the first.
   * (A 404 from an owner screen therefore keeps that screen's panel; the owner sees it, not a
   * customer.) Keep segments with their own `opengraph-image` out of route groups: Next adds a
   * hash to those image URLs.
   */
  aside?: ReactNode;
  /** Usually `<NaplesFooter currentSlug="..." />`. */
  footer?: ReactNode;
  className?: string;
}

/**
 * Mobile-first page frame for every tool: a white header with the Naples AI mark and the tool
 * name (64px tall on a phone, 72px from `sm`), a centred `main` that stays at phone width
 * (`max-w-screen-sm`) and a footer slot. Render it once per route-group layout (see `aside`).
 */
export function AppShell({
  toolName,
  homeHref = '/',
  headerRight,
  children,
  aside,
  footer,
  className,
}: AppShellProps) {
  return (
    <div className={cn('flex min-h-dvh flex-col bg-background text-ink', className)}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-0 focus:top-0 focus:z-50 focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-screen-sm flex-wrap items-center gap-x-3 px-4">
          <div className="flex min-h-16 items-center gap-3 sm:min-h-18">
            <a
              href="https://naplesaiagency.com"
              className="inline-flex min-h-tap items-center gap-2 text-base font-semibold text-brand-deep"
            >
              <NaplesMark />
              Naples AI
            </a>
            <span aria-hidden="true" className="h-5 w-px bg-line" />
            <a
              href={homeHref}
              className="inline-flex min-h-tap items-center text-base font-medium text-ink"
            >
              {toolName}
            </a>
          </div>
          {headerRight && (
            <div className="order-last -mx-2 flex basis-full items-center gap-1 overflow-x-auto pb-1 sm:order-none sm:mx-0 sm:ml-auto sm:basis-auto sm:pb-0">
              {headerRight}
            </div>
          )}
        </div>
      </header>
      {aside ? (
        <div className="flex w-full flex-1 flex-col">
          <main id="main" className="mx-auto w-full max-w-screen-sm px-4 py-8">
            {children}
          </main>
          <div className="mx-auto w-full max-w-screen-sm px-4 pb-8">{aside}</div>
        </div>
      ) : (
        <main id="main" className="mx-auto w-full max-w-screen-sm flex-1 px-4 py-8">
          {children}
        </main>
      )}
      {footer}
    </div>
  );
}
