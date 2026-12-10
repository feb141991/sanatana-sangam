import React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_KATHAS, toKathaSummary } from '@/lib/katha-library';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: any) =>
    React.createElement('a', { href: typeof href === 'string' ? href : '#', ...props }, children),
}));

vi.mock('framer-motion', () => {
  const createMotion = (tag: string) => {
    const MotionMock = React.forwardRef(({ children, whileTap: _w, whileInView: _wi, layout: _l, viewport: _v, initial: _i, animate: _a, exit: _e, transition: _t, ...props }: any, ref: any) =>
      React.createElement(tag, { ref, ...props }, children)
    );
    // next build lints test files under src/app; an anonymous forwardRef fails react/display-name.
    MotionMock.displayName = `motion.${tag}`;
    return MotionMock;
  };
  return {
    motion: new Proxy({}, { get: (_target, prop: string) => createMotion(prop) }),
    AnimatePresence: ({ children }: any) => React.createElement(React.Fragment, null, children),
  };
});

import KathaClient from './KathaClient';

describe('KathaClient hydration stability', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders identical HTML across different client clocks/timezones when given server dayOfYear', () => {
    const allSummaries = ALL_KATHAS.map(toKathaSummary);
    const props = {
      todayKatha: allSummaries[0],
      weekKathas: allSummaries.slice(1, 6),
      traditionKathas: allSummaries.slice(0, 6),
      allKathas: allSummaries,
      tradition: 'hindu',
      userName: 'Sadhak',
      dayOfYear: 42,
    };

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T23:59:59Z'));
    const htmlAtUtcMidnight = renderToString(React.createElement(KathaClient, props));

    vi.setSystemTime(new Date('2026-12-08T18:30:00Z'));
    const htmlAtDifferentDate = renderToString(React.createElement(KathaClient, props));

    expect(htmlAtUtcMidnight).toBe(htmlAtDifferentDate);
  });
});
