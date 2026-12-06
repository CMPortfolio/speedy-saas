import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HONEYPOT_FIELD } from '@speedy/lib/email-lead';

import { EmailPrompt } from './email-prompt';
import { leadPromptKey, markCoreActionDone, parseLeadPromptState } from './lead-prompt';

const SLUG = 'missed-call';

const renderPrompt = () =>
  render(<EmailPrompt toolSlug={SLUG} signInHref="/sign-in?next=/setup" />);

const finishCoreAction = () => {
  act(() => {
    markCoreActionDone(SLUG);
  });
};

const okResponse = () => new Response(JSON.stringify({ ok: true }), { status: 201 });

describe('EmailPrompt', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows nothing before the first completed core action', () => {
    renderPrompt();

    expect(screen.queryByTestId('email-prompt')).not.toBeInTheDocument();
  });

  it('appears after the first completed core action, with consent and unsubscribe words', () => {
    renderPrompt();

    finishCoreAction();

    const prompt = screen.getByTestId('email-prompt');
    expect(prompt).toHaveTextContent('Want us to tell you when we build the next free tool?');
    expect(prompt).toHaveTextContent(/unsubscribe/i);
    expect(screen.getByLabelText('Your email')).toBeInTheDocument();
  });

  it('hides when dismissed and stays hidden on this device', async () => {
    const view = renderPrompt();
    finishCoreAction();

    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    view.unmount();
    renderPrompt();

    expect(screen.queryByTestId('email-prompt')).not.toBeInTheDocument();
    expect(
      parseLeadPromptState(window.localStorage.getItem(leadPromptKey(SLUG))).dismissCount,
    ).toBe(1);
  });

  it('says what is wrong with a bad email and sends nothing', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    renderPrompt();
    finishCoreAction();

    await userEvent.type(screen.getByLabelText('Your email'), 'maria at gulf');
    await userEvent.click(screen.getByRole('button', { name: 'Tell me' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter an email like');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends a good email with the hidden field, thanks the owner and offers an account separately', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    renderPrompt();
    finishCoreAction();

    await userEvent.type(screen.getByLabelText('Your email'), 'Owner@Resend.dev');
    await userEvent.click(screen.getByRole('button', { name: 'Tell me' }));

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/leads');
    expect(JSON.parse(String(init?.body))).toEqual({
      email: 'owner@resend.dev',
      source: 'after-first-use',
      [HONEYPOT_FIELD]: '',
    });
    expect(await screen.findByTestId('email-prompt-thanks')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Save my work to an account' })).toHaveAttribute(
      'href',
      '/sign-in?next=/setup',
    );
    expect(
      parseLeadPromptState(window.localStorage.getItem(leadPromptKey(SLUG))).submittedAt,
    ).not.toBeNull();
  });

  it('shows the server message when saving fails and keeps the form', async () => {
    const failed = new Response(
      JSON.stringify({ ok: false, error: { code: 'server_error', message: 'Try again soon.' } }),
      { status: 500 },
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => failed),
    );
    renderPrompt();
    finishCoreAction();

    await userEvent.type(screen.getByLabelText('Your email'), 'owner@resend.dev');
    await userEvent.click(screen.getByRole('button', { name: 'Tell me' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Try again soon.');
    expect(screen.getByLabelText('Your email')).toBeInTheDocument();
  });
});
