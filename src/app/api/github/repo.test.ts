import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as route from '@/app/api/github/repo/route';

// Mock fetch responses for GitHub API
const repoResp = {
  full_name: 'x-TheFox/portfolio',
  private: false,
  description: 'Example',
  language: 'TypeScript',
  stargazers_count: 10,
  forks_count: 2,
  updated_at: '2025-01-01T00:00:00Z',
  html_url: 'https://github.com/x-TheFox/portfolio',
};

const readmeResp = {
  content: Buffer.from('# Title\n\nThis is a README.').toString('base64'),
  encoding: 'base64',
};

describe('GET /api/github/repo', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        if (url.includes('/readme')) {
          return Response.json(readmeResp, { status: 200 });
        }
        return Response.json(repoResp, { status: 200 });
      })
    );
  });

  it('returns repo meta for url param', async () => {
    const req = new Request('https://example.com/api/github/repo?url=https://github.com/x-TheFox/portfolio');
    const res = await route.GET(req);
    const data = await res.json();

    expect(data.name).toBe('x-TheFox/portfolio');
    expect(data.language).toBe('TypeScript');
    expect(data.readmeSnippet).toContain('This is a README');
  });

  it('does not reveal a private repo the server token can read', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ...repoResp, private: true, description: 'secret plan' })));
    const res = await route.GET(new Request('https://example.com/api/github/repo?owner=x-TheFox&repo=hidden'));
    const body = await res.text();

    expect(res.status).toBe(500);
    expect(body).not.toContain('secret plan');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
