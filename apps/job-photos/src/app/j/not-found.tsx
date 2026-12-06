import { NotFoundMessage } from '@/components/not-found-message';

/**
 * A share link that does not exist. `j/layout.tsx` already renders the shell (no other-tools
 * panel), so this is the content only: one page frame.
 */
export default function ShareNotFound() {
  return <NotFoundMessage />;
}
