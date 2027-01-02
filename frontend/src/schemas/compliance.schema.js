/** Zod validation for /api/compliance: drivers and licences of the trucks, paper dates, Excel. */
import { z } from 'zod';
import { num, str } from './primitives.js';

const bool = z.boolean().nullish();

export const truckDriversSchema = z
  .object({
    data: z.array(
      z
        .object({
          vehicleId: z.string(),
          driver: z.object({ id: z.string(), name: str, since: str }).passthrough(),
          licence: z
            .object({
              id: str,
              uploaded: bool,
              expiryDate: str,
              expirySource: str,
              isVerified: bool,
              readAutomatically: bool,
              ocrStatus: str,
              uploadedAt: str,
              numberEnding: str,
            })
            .passthrough()
            .nullish(),
        })
        .passthrough(),
    ),
    meta: z.object({ trucks: num, linked: num }).passthrough().nullish(),
  })
  .passthrough();

export const employeeLicenceSchema = z
  .object({
    id: z.string(),
    name: str,
    role: str,
    licenseNumber: str,
    dateOfBirth: str,
    expiryDate: str,
    expirySource: str,
  })
  .passthrough();

export const paperDateSchema = z
  .object({
    vehicleId: z.string(),
    docType: z.string(),
    id: str,
    hasPhoto: bool,
    expiryDate: str,
    expirySource: str,
  })
  .passthrough();

export const importResultSchema = z
  .object({
    dryRun: bool,
    counts: z.object({ change: z.number(), same: z.number(), error: z.number() }).passthrough(),
    rows: z.array(
      z
        .object({
          id: str,
          name: str,
          status: z.string(),
          changes: z.array(z.object({ field: z.string(), from: str, to: str }).passthrough()),
          errors: z.array(z.string()),
          warnings: z.array(z.string()).nullish(),
        })
        .passthrough(),
    ),
  })
  .passthrough();
