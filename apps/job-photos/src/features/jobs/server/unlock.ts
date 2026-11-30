'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { createServiceSupabase } from '@speedy/auth/server';

import { SHARE_SLUG_PATTERN } from '@/lib/share-url';

import { PIN_COOKIE_MAX_AGE, pinCookieName, pinToken, tryPin } from '../share-pin';
import { getJobBySlug } from './repo';

export interface UnlockState {
  error: string | null;
}

/**
 * The customer types the PIN from the owner's text. Right: a cookie for this link only, then the
 * page. Wrong: the try is counted on the job, and the 10th wrong try locks it for 15 minutes.
 */
export async function unlockShare(
  slug: string,
  _prev: UnlockState,
  form: FormData,
): Promise<UnlockState> {
  if (!SHARE_SLUG_PATTERN.test(slug)) return { error: 'This link is not right.' };
  const job = await getJobBySlug(slug);
  if (!job?.share_pin) redirect(`/j/${slug}`);

  const typed = String(form.get('pin') ?? '');
  const outcome = tryPin(
    {
      pin: job.share_pin,
      failures: job.share_pin_failures,
      lockedUntil: job.share_pin_locked_until,
    },
    typed,
  );
  const jobs = createServiceSupabase().schema('job_photos').from('jobs');

  if (outcome.result === 'locked') {
    return { error: 'Too many wrong tries. Wait 15 minutes, then try again.' };
  }
  if (outcome.result === 'wrong') {
    const { error } = await jobs
      .update({ share_pin_failures: outcome.failures, share_pin_locked_until: outcome.lockedUntil })
      .eq('id', job.id);
    if (error) throw error;
    return {
      error: outcome.lockedUntil
        ? 'Too many wrong tries. Wait 15 minutes, then try again.'
        : 'That PIN is not right. Check the text from the business.',
    };
  }

  if (job.share_pin_failures > 0 || job.share_pin_locked_until) {
    await jobs.update({ share_pin_failures: 0, share_pin_locked_until: null }).eq('id', job.id);
  }
  const jar = await cookies();
  jar.set(pinCookieName(slug), pinToken(slug, job.share_pin), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: `/j/${slug}`,
    maxAge: PIN_COOKIE_MAX_AGE,
  });
  redirect(`/j/${slug}`);
}
