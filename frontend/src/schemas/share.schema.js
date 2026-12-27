/** Zod validation for share links (GET/POST /api/share and the public link pages). */
import { z } from 'zod';
import { str, num } from './primitives.js';

/** What a link shows. Links made before `mode` existed carry only trailHours. */
export const shareOptionsSchema = z
  .object({ mode: str, trailHours: num, from: str, to: str })
  .passthrough()
  .nullish();

const shareLink = z
  .object({
    token: str,
    url: str,
    label: str,
    options: shareOptionsSchema,
    expiresAt: str,
    active: z.boolean().nullish(),
    sharedBy: str,
    createdAt: str,
    accessCount: num,
    trailHasPoints: z.boolean().nullish(),
  })
  .passthrough();

export const shareLinkSchema = shareLink;
export const shareLinksSchema = z.array(shareLink);

/** GET /api/public/share/:token — a trail-only link has no position and no status. */
export const publicShareSchema = z
  .object({
    registrationNumber: str,
    label: str,
    mode: str,
    trailHours: num,
    trailFrom: str,
    trailTo: str,
    status: str,
    speed: num,
    ignition: str,
    latitude: num,
    longitude: num,
    eventDateTime: str,
    isStale: z.boolean().nullish(),
  })
  .passthrough();
