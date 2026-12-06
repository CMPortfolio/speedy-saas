import { z } from 'zod';

/**
 * The marketing email an owner leaves after using a tool. Shared by the prompt in the browser
 * (so the field says what is wrong before anything is sent) and the server route.
 */
export const EMAIL_LEAD_SOURCES = ['after-first-use'] as const;

export type EmailLeadSource = (typeof EMAIL_LEAD_SOURCES)[number];

/** The hidden field a person never sees. A bot that fills every field fills this one too. */
export const HONEYPOT_FIELD = 'hp_leave_blank';

export const MAX_EMAIL_LENGTH = 254;

export const EMAIL_LEAD_MESSAGES = {
  invalidEmail: 'Enter an email like name@yourbusiness.com.',
  rateLimited: 'Too many tries from here. Wait a few minutes and try again.',
  serverError: 'We could not save that. Try again in a minute.',
} as const;

export const emailLeadSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(MAX_EMAIL_LENGTH, EMAIL_LEAD_MESSAGES.invalidEmail)
    .pipe(z.email(EMAIL_LEAD_MESSAGES.invalidEmail)),
  source: z.enum(EMAIL_LEAD_SOURCES).default('after-first-use'),
});

export type EmailLeadInput = z.infer<typeof emailLeadSchema>;

export type EmailLeadParse = { ok: true; value: EmailLeadInput } | { ok: false; error: string };

/** Validate what the prompt sends. The error is the first problem, in plain words. */
export const parseEmailLead = (raw: unknown): EmailLeadParse => {
  const parsed = emailLeadSchema.safeParse(raw);
  if (parsed.success) return { ok: true, value: parsed.data };
  const isEmailIssue = parsed.error.issues.some((issue) => issue.path[0] === 'email');
  return {
    ok: false,
    error: isEmailIssue ? EMAIL_LEAD_MESSAGES.invalidEmail : 'Something in that form is not right.',
  };
};

/** True when the hidden honeypot field has anything in it. */
export const isHoneypotFilled = (raw: unknown): boolean => {
  if (typeof raw !== 'object' || raw === null) return false;
  const value: unknown = Reflect.get(raw, HONEYPOT_FIELD);
  return typeof value === 'string' && value.trim() !== '';
};
