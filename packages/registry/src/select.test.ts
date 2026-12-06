import { describe, expect, it } from 'vitest';

import { getTool, problemFor, selectMoreTools, selectSpeedyTools, websiteEntry } from './select';
import { TOOLS } from './tools';
import type { Tool } from './tools';

const site: Tool = {
  slug: 'site',
  name: 'Site',
  pitch: 'The website.',
  url: 'https://example.com',
  tradeTags: ['general'],
  status: 'live',
  kind: 'website',
};

function tool(slug: string, tradeTags: Tool['tradeTags'], status: Tool['status'] = 'live'): Tool {
  return {
    slug,
    name: slug,
    pitch: `${slug} pitch`,
    url: `https://${slug}.example.com`,
    tradeTags,
    status,
    kind: 'tool',
  };
}

const fixture: readonly Tool[] = [
  site,
  tool('lawn-quotes', ['lawn', 'outdoor', 'home-services']),
  tool('pool-logs', ['pool', 'outdoor', 'home-services']),
  tool('menu-photos', ['restaurants']),
  tool('rain-day', ['lawn', 'outdoor'], 'building'),
  tool('shop-hours', ['retail']),
  tool('sprinkler-check', ['lawn', 'home-services']),
];

const slugs = (tools: Tool[]) => tools.map((t) => t.slug);

describe('selectMoreTools', () => {
  it('never returns the current tool', () => {
    expect(slugs(selectMoreTools(fixture, 'lawn-quotes', 10))).not.toContain('lawn-quotes');
  });

  it('never returns building entries or the website', () => {
    const picked = slugs(selectMoreTools(fixture, 'menu-photos', 10));
    expect(picked).not.toContain('rain-day');
    expect(picked).not.toContain('site');
  });

  it('prefers tools sharing more trade tags, then registry order', () => {
    expect(slugs(selectMoreTools(fixture, 'lawn-quotes', 10))).toEqual([
      'pool-logs',
      'sprinkler-check',
      'menu-photos',
      'shop-hours',
    ]);
  });

  it('fills with other live tools when nothing shares a tag', () => {
    expect(slugs(selectMoreTools(fixture, 'menu-photos', 2))).toEqual(['lawn-quotes', 'pool-logs']);
  });

  it('caps at the limit, 3 by default', () => {
    expect(selectMoreTools(fixture, 'shop-hours')).toHaveLength(3);
    expect(selectMoreTools(fixture, 'shop-hours', 1)).toHaveLength(1);
    expect(selectMoreTools(fixture, 'shop-hours', 0)).toHaveLength(0);
  });

  it('works when the current slug is unknown or missing', () => {
    expect(slugs(selectMoreTools(fixture, 'not-registered-yet'))).toEqual([
      'lawn-quotes',
      'pool-logs',
      'menu-photos',
    ]);
    expect(selectMoreTools(fixture, undefined)).toHaveLength(3);
  });

  it('runs against the real registry without returning the website or building tools', () => {
    for (const picked of selectMoreTools(TOOLS, 'milo', 10)) {
      expect(picked.kind).toBe('tool');
      expect(picked.status).toBe('live');
      expect(picked.slug).not.toBe('milo');
    }
  });
});

describe('getTool', () => {
  it('finds a tool by slug and returns undefined for unknown slugs', () => {
    expect(getTool('pool-logs', fixture)?.name).toBe('pool-logs');
    expect(getTool('nope', fixture)).toBeUndefined();
    expect(getTool('milo')?.kind).toBe('tool');
  });
});

describe('problemFor', () => {
  it('returns the problem line when the tool has one', () => {
    expect(problemFor({ ...tool('x', ['general']), problem: 'Is X a problem?' })).toBe(
      'Is X a problem?',
    );
  });

  it('falls back to the pitch so a new tool still shows up', () => {
    expect(problemFor(tool('x', ['general']))).toBe('x pitch');
  });
});

describe('selectSpeedyTools', () => {
  const speedy = (slug: string, status: Tool['status'] = 'live'): Tool => ({
    ...tool(slug, ['general'], status),
    speedySaas: true,
  });
  const set: readonly Tool[] = [
    site,
    speedy('a'),
    speedy('b'),
    speedy('c', 'building'),
    tool('other-product', ['general']),
  ];

  it('returns only live Speedy SaaS tools, never the current one', () => {
    expect(slugs(selectSpeedyTools(set, 'a'))).toEqual(['b']);
  });

  it('never returns other products, building tools or the website', () => {
    expect(slugs(selectSpeedyTools(set, undefined))).toEqual(['a', 'b']);
  });

  it('keeps registry order and has no limit', () => {
    const many = ['a', 'b', 'c', 'd', 'e'].map((slug) => speedy(slug));

    expect(slugs(selectSpeedyTools(many, 'a'))).toEqual(['b', 'c', 'd', 'e']);
  });
});

describe('websiteEntry', () => {
  it('returns the single website entry', () => {
    expect(websiteEntry(fixture).slug).toBe('site');
    expect(websiteEntry().url).toBe('https://naplesaiagency.com');
  });

  it('throws when the registry has no website', () => {
    expect(() => websiteEntry([tool('x', ['general'])])).toThrow();
  });
});

describe('TOOLS', () => {
  it('gives every Speedy SaaS tool a problem line phrased as a question', () => {
    const speedy = TOOLS.filter((t) => t.speedySaas === true);

    expect(speedy.map((t) => t.slug)).toEqual(
      expect.arrayContaining(['job-photos', 'missed-call', 'rain-day']),
    );
    for (const entry of speedy) {
      expect(entry.problem, entry.slug).toMatch(/\?$/);
    }
  });

  it('keeps MILO, MIA, Duelendar, EasyBoard and the website out of the Speedy SaaS set', () => {
    const speedy = TOOLS.filter((t) => t.speedySaas === true).map((t) => t.slug);

    for (const slug of ['milo', 'mia', 'duelendar', 'easyboard', 'naples-ai']) {
      expect(speedy).not.toContain(slug);
    }
  });

  it('has unique slugs and exactly one website', () => {
    const all = TOOLS.map((t) => t.slug);
    expect(new Set(all).size).toBe(all.length);
    expect(TOOLS.filter((t) => t.kind === 'website')).toHaveLength(1);
  });
});

describe('inFooter', () => {
  it('keeps a live tool marked inFooter: false out of the footer', () => {
    const tools = [tool('a', ['pool']), { ...tool('b', ['pool']), inFooter: false }];
    expect(selectMoreTools(tools, undefined).map((t) => t.slug)).toEqual(['a']);
  });

  it('never shows MILO under the trades tools', () => {
    for (const slug of ['job-photos', 'missed-call', 'rain-day']) {
      expect(selectMoreTools(TOOLS, slug, 10).map((t) => t.slug)).not.toContain('milo');
    }
  });
});
