import type { Tool } from '@speedy/registry/tools';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { OtherToolsPanel } from './other-tools-panel';

const site: Tool = {
  slug: 'site',
  name: 'Naples AI',
  pitch: 'The website.',
  url: 'https://naplesaiagency.com',
  tradeTags: ['general'],
  status: 'live',
  kind: 'website',
};

function tool(
  slug: string,
  status: Tool['status'] = 'live',
  problem?: string,
  speedySaas = true,
): Tool {
  return {
    slug,
    name: `Tool ${slug}`,
    pitch: `Pitch ${slug}`,
    ...(problem ? { problem } : {}),
    url: `https://${slug}.naplesaiagency.com`,
    tradeTags: ['general'],
    status,
    kind: 'tool',
    ...(speedySaas ? { speedySaas: true } : {}),
  };
}

const tools: readonly Tool[] = [
  site,
  tool('a', 'live', 'Problem a?'),
  tool('b', 'live', 'Problem b?'),
  tool('c', 'building', 'Problem c?'),
  tool('d'),
  tool('other-product', 'live', 'Other product problem?', false),
];

describe('OtherToolsPanel', () => {
  it('asks the question and lists each other live tool as its problem with a link', () => {
    render(<OtherToolsPanel currentSlug="a" tools={tools} />);

    const panel = screen.getByRole('complementary', { name: 'Is this a problem you face?' });
    const link = within(panel).getByRole('link', { name: /Problem b\?/ });

    expect(link).toHaveAttribute('href', 'https://b.naplesaiagency.com');
    expect(within(panel).getByText('Tool b')).toBeInTheDocument();
  });

  it('never lists the current tool', () => {
    render(<OtherToolsPanel currentSlug="a" tools={tools} />);

    expect(screen.queryByText(/Problem a\?/)).not.toBeInTheDocument();
  });

  it('never lists a live product that is not a Speedy SaaS tool', () => {
    render(<OtherToolsPanel currentSlug="a" tools={tools} />);

    expect(screen.queryByText(/Other product problem\?/)).not.toBeInTheDocument();
    expect(screen.queryByText('Tool other-product')).not.toBeInTheDocument();
  });

  it('never lists a tool that is not live', () => {
    render(<OtherToolsPanel currentSlug="a" tools={tools} />);

    expect(screen.queryByText(/Problem c\?/)).not.toBeInTheDocument();
    expect(screen.queryByText('Tool c')).not.toBeInTheDocument();
  });

  it('falls back to the pitch for a tool with no problem line yet', () => {
    render(<OtherToolsPanel currentSlug="a" tools={tools} />);

    expect(screen.getByRole('link', { name: /Pitch d/ })).toHaveAttribute(
      'href',
      'https://d.naplesaiagency.com',
    );
  });

  it('links back to Naples AI', () => {
    render(<OtherToolsPanel currentSlug="a" tools={tools} />);

    expect(screen.getByRole('link', { name: /Naples AI/ })).toHaveAttribute(
      'href',
      'https://naplesaiagency.com',
    );
  });

  it('renders nothing when there is no other live tool', () => {
    render(<OtherToolsPanel currentSlug="a" tools={[site, tool('a'), tool('c', 'building')]} />);

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('shows every other live tool, not just three', () => {
    const many = [site, ...['a', 'b', 'c', 'd', 'e', 'f'].map((slug) => tool(slug))];

    render(<OtherToolsPanel currentSlug="a" tools={many} />);

    expect(within(screen.getByRole('list')).getAllByRole('link')).toHaveLength(5);
  });
});
