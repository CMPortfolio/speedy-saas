import { NotFoundMessage } from '@/components/not-found-message';

/**
 * notFound() from an owner screen (for example a record that does not exist). The `(tool)`
 * layout already renders the shell, so this is the content only: one page frame.
 */
export default function ToolNotFound() {
  return <NotFoundMessage />;
}
