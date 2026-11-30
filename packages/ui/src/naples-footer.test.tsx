import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { NaplesFooter } from './naples-footer';

describe('NaplesFooter', () => {
  it('renders the Naples AI line, the site link, the Built by link and small print', () => {
    render(<NaplesFooter currentSlug="job-photos" />);
    const footer = screen.getByRole('contentinfo');
    expect(footer).toBeInTheDocument();
    expect(screen.getByTestId('footer-pitch')).toHaveTextContent(
      'Custom AI solutions for businesses in Naples and Southwest Florida.',
    );
    expect(screen.getByRole('link', { name: 'See what Naples AI builds' })).toHaveAttribute(
      'href',
      'https://naplesaiagency.com',
    );
    expect(screen.getByText(/Built by/)).toBeInTheDocument();
    const builtBy = within(screen.getByText(/Built by/)).getByRole('link', { name: 'Naples AI' });
    expect(builtBy).toHaveAttribute('href', 'https://naplesaiagency.com');
    expect(screen.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument();
    // No product list: no other tools, MILO or MIA.
    expect(screen.queryByRole('navigation', { name: 'More from Naples AI' })).toBeNull();
    for (const name of ['MILO', 'MIA', 'Rain Day', 'Missed Call Text-Back']) {
      expect(screen.queryByText(name)).not.toBeInTheDocument();
    }
  });

  it('renders without a current slug', () => {
    render(<NaplesFooter />);
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
