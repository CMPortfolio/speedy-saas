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
