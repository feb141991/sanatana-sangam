import Link from 'next/link';
import type { Guide2027 } from '@/config/guides-2027';

export function Guide2027Links({ guides }: { guides: readonly Guide2027[] }) {
  return (
    <section aria-labelledby="guides-2027-heading" className="mt-10 rounded-2xl border border-[#c5a059]/20 bg-[#16100a] p-5">
      <h2 id="guides-2027-heading" className="text-lg font-serif font-semibold text-[#c5a059] mb-3">
        2027 date guides
      </h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
        {guides.map((guide) => (
          <li key={guide.slug}>
            <Link href={`/journal/${guide.slug}`} className="flex min-h-11 items-center text-sm text-[#f7f2ea]/85 underline underline-offset-4 hover:text-[#c5a059]">
              {guide.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
