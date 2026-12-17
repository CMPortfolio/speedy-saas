import { createEnv, envHelpers } from '@speedy/lib/env';
import { z } from 'zod';

/**
 * This tool's environment. Server vars are never readable in the browser; client vars must
 * start with NEXT_PUBLIC_. No Supabase: Route Planner has no sign-in and stores nothing.
 */
export const env = createEnv({
  server: {
    APP_URL: z.url().default('http://localhost:3004'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    NODE_ENV: envHelpers.nodeEnv,
    ROUTE_PROVIDERS: z.enum(['osm', 'fake']).default('osm'),
    RAILWAY_ENVIRONMENT: z.string().optional(),
  },
  client: {
    NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
    NEXT_PUBLIC_POSTHOG_HOST: z.url().default('https://us.i.posthog.com'),
  },
  skipValidation: process.env.SKIP_ENV_VALIDATION === '1',
});
