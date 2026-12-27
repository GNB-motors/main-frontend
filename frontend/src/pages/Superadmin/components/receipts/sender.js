/**
 * Who sent the photo. This is the uploader, never called the driver: the person who sends a
 * photo is not always the person who drove the truck.
 *
 * A guided receipt carries the user who uploaded it. A chat row carries `senderPerson`: a person
 * somebody named or found by phone number, or only the name that person uses in WhatsApp.
 */
import { isChatRow } from './chatDraft';

const NOBODY = { name: '', known: false, whatsappName: '', named: false };

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const fullName = (user) => [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();

/**
 * @returns {{ name: string, known: boolean, whatsappName: string, named: boolean }}
 *   known = the name is a person's, not a WhatsApp name; named = a reviewer gave it
 */
export const senderOf = (row) => {
  if (!isChatRow(row)) {
    const name = fullName(row?.userId);
    return name ? { ...NOBODY, name, known: true } : { ...NOBODY, name: text(row?.phoneE164) };
  }
  const person = row.senderPerson;
  // Without a person there is still the raw sender: a WhatsApp name or a phone number.
  const raw = text(row.sender) || text(row.phoneE164);
  if (!person) return { ...NOBODY, name: raw === 'unknown' ? '' : raw };
  const known = person.source === 'SET' || person.source === 'EMPLOYEE';
  return {
    name: text(person.name) || raw,
    known,
    whatsappName: text(person.whatsappName),
    named: person.source === 'SET',
  };
};

/** One line for a summary or a tooltip. A WhatsApp name is never passed off as a person's. */
export const uploadedByLine = (row) => {
  const { name, known } = senderOf(row);
  if (!name) return 'Uploader unknown';
  return known ? `Uploaded by ${name}` : `WhatsApp sender: ${name}`;
};
