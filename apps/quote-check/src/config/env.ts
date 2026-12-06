import { createEnv, envHelpers } from '@speedy/lib/env';
import { z } from 'zod';

/**
 * This tool's environment. Quote Check has no account and no database: the numbers an owner
 * types stay in the browser, so there are no Supabase variables here. Add a variable here and to
 * .env.example together.
 */
export const env = createEnv({
  server: {
    APP_URL: z.url().default('http://localhost:3004'),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    NODE_ENV: envHelpers.nodeEnv,
  },
  skipValidation: process.env.SKIP_ENV_VALIDATION === '1',
});
