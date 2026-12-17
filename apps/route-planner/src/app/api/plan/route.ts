import { logger } from '@speedy/lib/logger';

import { env } from '@/config/env';
import { handlePlan } from '@/features/route/api-handler';
import { chooseProviders } from '@/features/route/providers/select';
import { createRateLimiter } from '@/features/route/rate-limit';

export const dynamic = 'force-dynamic';

// One set per server process: the Nominatim queue, its cache and the rate limit are shared.
const providers = chooseProviders(env);
const limiter = createRateLimiter({ limit: 20, windowMs: 60 * 60 * 1000 });
const log = logger.child({ route: 'api/plan', providers: providers.kind });

export function POST(request: Request) {
  return handlePlan(request, { plan: providers, limiter, logger: log });
}
