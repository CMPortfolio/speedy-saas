import { updateSession } from '@speedy/auth/middleware';
import type { NextRequest } from 'next/server';

/**
 * Refreshes the Supabase session on every request. Add paths that need sign-in to protectedPaths.
 * /rain-day itself works signed out (customers on the phone); its history, replies, practice and
 * reschedule pages each call requireUser.
 */
export function proxy(request: NextRequest) {
  return updateSession(request, {
    protectedPaths: [
      '/customers',
      '/settings',
      '/rain-day/history',
      '/rain-day/replies',
      '/rain-day/practice',
    ],
  });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt)$).*)',
  ],
};
