/**
 * Links that open the phone's own Messages app with the text filled in, so the owner sends it
 * from their own number. Nothing is sent by us.
 *
 * `sms:<number>?&body=<text>` is the one form that iOS and Android both read: iOS takes the body
 * after `&`, Android after `?`. The number is optional; without it the owner picks the recipient.
 */
export function smsHref(body: string, to?: string | null): string {
  const recipient = to ? to.replace(/[^\d+]/g, '') : '';
  return `sms:${recipient}?&body=${encodeURIComponent(body)}`;
}
