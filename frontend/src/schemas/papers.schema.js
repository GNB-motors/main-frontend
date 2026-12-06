/**
 * Zod validation for the papers board and its history (build plan I-5).
 * Permissive by design (see schemas/primitives.js): the item and the event
 * keep every field the server sends, and a field the server omits never fails
 * the parse — the normalisers in PapersService keep their own defaults.
 */
import { z } from 'zod';
import { str, money } from './primitives.js';

/** A moment in time: an ISO string, a timestamp, or nothing. */
const when = z.union([z.string(), z.number()]).nullish();

const paperActionSchema = z
  .object({
    code: str,
    label: str,
    method: str,
    path: str,
    url: str,
  })
  .passthrough();

const paperDocumentSchema = z
  .object({
    number: str,
    label: str,
  })
  .passthrough()
  .nullish();

const paperEtaSchema = z
  .object({
    status: str,
    p50At: when,
    p90At: when,
    reason: str,
  })
  .passthrough()
  .nullish();

const paperAutopilotSchema = z
  .object({
    started: z.boolean().nullish(),
    reason: str,
  })
  .passthrough()
  .nullish();

/** One paper of the board, as the server sends it. */
export const paperItemSchema = z
  .object({
    id: str,
    kind: str,
    state: str,
    rung: money,
    deadlineAt: when,
    vehicleReg: str,
    loadId: str,
    paper: paperDocumentSchema,
    eta: paperEtaSchema,
    autopilot: paperAutopilotSchema,
    actions: z.array(paperActionSchema).nullish(),
    why: str,
  })
  .passthrough();

/** One rung of the ladder, as it was sent. */
export const paperEventSchema = z
  .object({
    at: when,
    type: str,
    rung: money,
    channel: str,
    to: str,
    text: str,
  })
  .passthrough();

/** The board: the papers, the counts of the server and the moment it looked. */
export const papersBoardSchema = z
  .object({
    items: z.array(paperItemSchema).nullish(),
    counts: z
      .object({
        AT_RISK: money,
        ON_TRACK: money,
        EXPIRED: money,
        ACTED: money,
      })
      .passthrough()
      .nullish(),
    asOf: when,
  })
  .passthrough();

/** Everything that happened to one paper. */
export const papersHistorySchema = z
  .object({
    events: z.array(paperEventSchema).nullish(),
  })
  .passthrough();
