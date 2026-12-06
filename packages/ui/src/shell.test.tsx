import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AppShell } from './shell';

describe('AppShell', () => {
  it('renders the aside after the main content so a phone shows it below the action', () => {
    render(
      <AppShell toolName="Tool" aside={<aside aria-label="Side">Side</aside>}>
        <p>Main action</p>
      </AppShell>,
    );

    const main = screen.getByRole('main');
    const side = screen.getByRole('complementary', { name: 'Side' });

    expect(main).toContainElement(screen.getByText('Main action'));
    expect(main).not.toContainElement(side);
    expect(main.compareDocumentPosition(side) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps main and the aside in the same centred phone-width column as the header', () => {
    const { container } = render(
      <AppShell toolName="Tool" aside={<aside aria-label="Side">Side</aside>}>
        <p>Main action</p>
      </AppShell>,
    );

    const headerInner = container.querySelector('header > div');
    const main = screen.getByRole('main');
    const sideColumn = screen.getByRole('complementary', { name: 'Side' }).parentElement;
    for (const el of [headerInner, main, sideColumn]) {
      expect(el).toHaveClass('mx-auto', 'w-full', 'max-w-screen-sm', 'px-4');
      expect(el?.className).not.toMatch(/\blg:/);
    }
  });

  it('leaves main exactly as before when there is no aside', () => {
    render(
      <AppShell toolName="Tool">
        <p>Main action</p>
      </AppShell>,
    );

    expect(screen.getByRole('main')).toHaveAttribute(
      'class',
      'mx-auto w-full max-w-screen-sm flex-1 px-4 py-8',
    );
  });

  it('renders just the main content when there is no aside', () => {
    render(
      <AppShell toolName="Tool">
        <p>Main action</p>
      </AppShell>,
    );

    expect(screen.getByRole('main')).toHaveTextContent('Main action');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});
