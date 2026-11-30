import 'server-only';

import { cookies } from 'next/headers';

import { SIGNED_URL_TTL_SECONDS, type PhotoKind } from '@/config/constants';
import { SHARE_SLUG_PATTERN } from '@/lib/share-url';
import { getStorage } from '@/lib/storage';

import { pinCookieName, tokenMatches } from '../share-pin';
import { shareState } from '../share-state';

import { getJobBySlug, listPhotos } from './repo';

export interface SharePhoto {
  id: string;
  kind: PhotoKind;
  url: string;
  width: number;
  height: number;
  position: number;
}

export interface ShareJob {
  id: string;
  title: string | null;
  note: string | null;
  businessName: string | null;
  logoUrl: string | null;
  reviewUrl: string | null;
  createdAt: string;
  before: SharePhoto[];
  after: SharePhoto[];
}

export type ShareResult =
  | { state: 'ok'; job: ShareJob }
  | { state: 'pin'; businessName: string | null }
  | { state: 'not_found' }
  | { state: 'expired' };

/** True when this phone already typed the job's PIN (or the job has none). */
async function unlocked(slug: string, pin: string | null): Promise<boolean> {
  if (!pin) return true;
  const jar = await cookies();
  return tokenMatches(jar.get(pinCookieName(slug))?.value, slug, pin);
}

/**
 * Everything the public share page needs, looked up by share_slug with the service client and
 * nothing else. A job with a PIN stays closed (state pin) until this phone has typed it. Photos come back as short-lived signed URLs. An unknown or malformed slug is
 * not_found; an anonymous job past its expiry is expired.
 */
export async function loadShareJob(slug: string): Promise<ShareResult> {
  if (!SHARE_SLUG_PATTERN.test(slug)) return { state: 'not_found' };
  const job = await getJobBySlug(slug);
  const state = shareState(job);
  if (state !== 'ok' || !job) return { state: state === 'ok' ? 'not_found' : state };
  // A PIN-protected job shows nothing but the business name until the PIN is typed.
  if (!(await unlocked(slug, job.share_pin))) {
    return { state: 'pin', businessName: job.business_name };
  }

  const storage = getStorage();
  const sign = (path: string) => storage.createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  const rows = await listPhotos(job.id);
  const [logoUrl, ...photos] = await Promise.all([
    job.logo_path ? sign(job.logo_path).catch(() => null) : Promise.resolve(null),
    ...rows.map(async (row): Promise<SharePhoto> => ({
      id: row.id,
      kind: row.kind,
      url: await sign(row.storage_path),
      width: row.width,
      height: row.height,
      position: row.position,
    })),
  ]);

  return {
    state: 'ok',
    job: {
      id: job.id,
      title: job.title,
      note: job.note,
      businessName: job.business_name,
      logoUrl,
      reviewUrl: job.review_url,
      createdAt: job.created_at,
      before: photos.filter((p) => p.kind === 'before'),
      after: photos.filter((p) => p.kind === 'after'),
    },
  };
}
