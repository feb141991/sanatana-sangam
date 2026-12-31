import type { Metadata } from "next";
import Link from "next/link";
import PublicPageShell from "@/components/public/PublicPageShell";
import { BreadcrumbJsonLd, JsonLd } from "@/components/seo/JsonLd";

export const metadata: Metadata = {
  title: "What Is Shoonaya? Sacred Days & Panchang App",
  description:
    "Know when tomorrow is sacred. A free Panchang app with festival and vrat reminders and japa, for Hindu, Sikh, Buddhist and Jain traditions.",
  alternates: {
    canonical: "https://www.shoonaya.com/what-is-shoonaya",
  },
  openGraph: {
    title: "What Is Shoonaya? Sacred Days & Panchang App",
    description:
      "Know when tomorrow is sacred. A free Panchang app with festival and vrat reminders and japa, for Hindu, Sikh, Buddhist and Jain traditions.",
    url: "https://www.shoonaya.com/what-is-shoonaya",
  },
};

export default function WhatIsShoonayaPage() {
  const disambiguationAnswer =
    "No. Shoonaya (shoonaya.com, operated by The RDS Ventures) is a free multi-tradition app for sacred days, Panchang, scripture and daily practice. It is not affiliated with any stock brokerage, demat account, or financial trading platform.";

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Is Shoonaya affiliated with stock trading or brokerage platforms?",
        acceptedAnswer: {
          "@type": "Answer",
          text: disambiguationAnswer,
        },
      },
      {
        "@type": "Question",
        name: "Is Shoonaya free?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "All features currently available in Shoonaya are free to use. There are no paid plans or subscriptions at this time.",
        },
      },
      {
        "@type": "Question",
        name: "Is Shoonaya live?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Shoonaya is live on Google Play for Android and on the web at shoonaya.com. The iOS app is coming soon.",
        },
      },
    ],
  };

  return (
    <PublicPageShell
      eyebrow="About the App"
      title="What is Shoonaya?"
      intro="Know when tomorrow is sacred. Shoonaya is an app for sacred days and daily practice. It reminds you before a festival or vrat, shows the Panchang for the city you set, and gives you a japa mala, a daily verse, Live Darshan and stories. Hindu, Sikh, Buddhist and Jain practice each have their own experience."
      asideTitle="The Name"
      asideBody="Shoonaya draws inspiration from śūnya (शून्य), a Sanskrit word associated with zero and emptiness. ‘Find your infinite’ is an invitation to pause, return inward, and make space for what matters."
    >
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://www.shoonaya.com" },
          { name: "What Is Shoonaya?", url: "https://www.shoonaya.com/what-is-shoonaya" },
        ]}
      />
      <JsonLd data={faqSchema} />
      <section>
        <h2 className="font-display text-2xl font-semibold text-[color:var(--text-cream)] mb-2">
          Who is it for?
        </h2>
        <p>
          Shoonaya is for people who want to stay connected to sacred time and spiritual practice while living full, modern lives. It can also help families and diaspora communities keep meaningful practices, learning, and connection close across distance.
        </p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-[color:var(--text-cream)] mb-2">
          What does it include?
        </h2>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Daily practice:</strong> make room for Japa, sadhana, and reflection at a pace that fits your day.
          </li>
          <li>
            <strong>
              <Link href="/panchang" className="text-[color:var(--brand-primary-strong)] hover:underline">
                Shoonaya Panchang and sacred time
              </Link>
              :
            </strong>{" "}
            see daily tithi, nakshatra, and selected timings with local context.
          </li>
          <li>
            <strong>
              <Link href="/vrat" className="text-[color:var(--brand-primary-strong)] hover:underline">
                Vrat and festival observances
              </Link>
              :
            </strong>{" "}
            notice sacred days such as Ekadashi and Amavasya, with guidance where available.
          </li>
          <li>
            <strong>Shoonaya Japa Mala:</strong> use a 108-bead mala counter to support a focused mantra practice.
          </li>
          <li>
            <strong>
              <Link href="/pathshala" className="text-[color:var(--brand-primary-strong)] hover:underline">
                Shoonaya Pathshala and scripture
              </Link>
              :
            </strong>{" "}
            explore texts and guided learning, including the Bhagavad Gita, Upanishads, Gurbani, Dhammapada, and Jain texts.
          </li>
          <li>
            <strong>
              <Link href="/rashiphala" className="text-[color:var(--brand-primary-strong)] hover:underline">
                Rashiphal and Kundali
              </Link>
              :
            </strong>{" "}
            explore chart views and reflective astrology features.
          </li>
          <li>
            <strong>
              <Link href="/journal" className="text-[color:var(--brand-primary-strong)] hover:underline">
                The Sanctuary Journal
              </Link>
              :
            </strong>{" "}
            read source-verified essays on deities, traditions, festivals, and daily practice.
          </li>
          <li>
            <strong>Live Darshan and sacred places:</strong> explore available streams and discover sacred places.
          </li>
          <li>
            <strong>Kul and Mandali:</strong> connect with family and community, and preserve family stories and lineage details.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-[color:var(--text-cream)] mb-2">
          Why not just use social media or video apps?
        </h2>
        <p>
          Sacred dates, daily practice, learning, and community often live in separate places. Shoonaya brings these experiences together in one space, so you can notice what is unfolding and choose how you want to engage. It is a companion for practice and discovery, not a substitute for personal guidance or tradition-specific teachers.
        </p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-[color:var(--text-cream)] mb-2">
          Which traditions does it support?
        </h2>
        <p>
          Shoonaya is rooted in <strong>Sanatan (Hindu)</strong> traditions and includes distinct content and experiences for <strong>Sikh</strong>, <strong>Jain</strong>, and <strong>Buddhist</strong> paths. These traditions have their own teachings and practices; available content and tools vary by feature.
        </p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-[color:var(--text-cream)] mb-2">
          Is it free?
        </h2>
        <p>
          All features currently available in Shoonaya are free to use. There are no paid plans or subscriptions at this time.
        </p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-[color:var(--text-cream)] mb-2">
          Is Shoonaya affiliated with stock trading or brokerage platforms?
        </h2>
        <p>{disambiguationAnswer}</p>
      </section>

      <section>
        <h2 className="font-display text-2xl font-semibold text-[color:var(--text-cream)] mb-2">
          Is it live?
        </h2>
        <p>
          Shoonaya is live on Google Play for Android and on the web at shoonaya.com. The iOS app is coming soon.
        </p>
      </section>
    </PublicPageShell>
  );
}
