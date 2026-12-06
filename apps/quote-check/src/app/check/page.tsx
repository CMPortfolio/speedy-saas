import type { Metadata } from 'next';

import { QuoteCheckFlow } from '@/components/quote-check-flow';

export const metadata: Metadata = { title: 'Check a price', robots: { index: false } };

/** The one moment: the owner is about to give a price. No account, nothing leaves the phone. */
export default function CheckPage() {
  return (
    <div className="py-2">
      <QuoteCheckFlow />
    </div>
  );
}
