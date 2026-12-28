import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchYouTubeVideoMeta } from './live-darshan-validation';

describe('fetchYouTubeVideoMeta', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses YouTube Data API directly when apiKey is present without calling oEmbed', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          items: [
            {
              snippet: {
                title: 'Kashi Vishwanath Live Aarti',
                channelTitle: 'Shri Kashi Vishwanath Temple',
                channelId: 'UC1234567890123456789012',
                liveBroadcastContent: 'live',
              },
              status: { privacyStatus: 'public', embeddable: true },
              liveStreamingDetails: { actualStartTime: '2026-12-22T05:00:00Z' },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const meta = await fetchYouTubeVideoMeta('dQw4w9WgXcQ', 'test-api-key');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain('googleapis.com/youtube/v3/videos');
    expect(meta).toEqual({
      title: 'Kashi Vishwanath Live Aarti',
      author: 'Shri Kashi Vishwanath Temple',
      channelId: 'UC1234567890123456789012',
      liveBroadcastContent: 'live',
      privacyStatus: 'public',
      embeddable: true,
      actualStartTime: '2026-12-22T05:00:00Z',
      actualEndTime: undefined,
    });
  });

  it('falls back to oEmbed when apiKey is omitted', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ title: 'Evening Aarti', author_name: 'Temple Channel' }), { status: 200 }),
    );

    const meta = await fetchYouTubeVideoMeta('dQw4w9WgXcQ');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String(fetchSpy.mock.calls[0]?.[0])).toContain('youtube.com/oembed');
    expect(meta).toEqual({ title: 'Evening Aarti', author: 'Temple Channel' });
  });
});
