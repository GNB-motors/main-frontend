/** Zod validation for the papers of vehicles and employees (links, GET /api/documents/employees). */
import { z } from 'zod';
import { num, str } from './primitives.js';

const bool = z.boolean().nullish();

/** A link to one file. It works for a limited time and carries a readable file name. */
export const paperLinkSchema = z
  .object({ url: z.string(), fileName: z.string(), mimeType: str, expiresInSeconds: num })
  .passthrough();

const employeePaper = z
  .object({
    id: str,
    uploaded: bool,
    expiryDate: str,
    isVerified: bool,
    readAutomatically: bool,
    ocrStatus: str,
    uploadedAt: str,
    mimeType: str,
    numberEnding: str,
  })
  .passthrough();

export const employeePapersSchema = z
  .object({
    data: z.array(
      z
        .object({
          id: z.string(),
          name: str,
          role: str,
          status: str,
          branchName: str,
          documents: z.record(z.string(), employeePaper.nullish()).nullish(),
        })
        .passthrough(),
    ),
    meta: z.object({ total: num, shown: num }).passthrough().nullish(),
  })
  .passthrough();
