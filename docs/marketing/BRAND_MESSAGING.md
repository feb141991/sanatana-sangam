# Shoonaya brand voice

**For every person, AI and agent that writes anything with Shoonaya's name on it.** This is the one source. If another
document, prompt or old page says something different, this file wins. Decided by the founder: the promise on 27 December
2026, its use everywhere on 1 January 2027.

## The three things to remember

| | Words | Job |
|---|---|---|
| **Name** | Shoonaya | What it is called |
| **Promise** | Know when tomorrow is sacred. | Why someone needs it. Comes **first** |
| **Signature** | Find your infinite. | How we sign off. Comes **last**, or beside the logo |

They never compete: one headline, the promise; the signature stays small, gold and italic, as part of the logo. Never set both in the same size, or join
them in one sentence.

The promise is about all sacred days, not only Ekadashi, and for all four traditions.

## Positioning

For people with full lives who don't want to miss what is sacred to them, Shoonaya is the app that tells them when a sacred day is coming and
helps them keep a daily practice, in their own tradition and for their own city.

## What we value

Approved by the founder on 1 January 2027. When a line is hard to judge, judge it by these.

1. **Truth before beauty.** We never invent a verse, a date or a source.
2. **Each tradition in its own words.** Hindu, Sikh, Buddhist and Jain paths are never blended.
3. **Calm, never fear.** No guilt, scare stories or promised miracles.
4. **Useful every day.** We say what something does, not how special it is.
5. **Your practice is private.** What you share is your choice.

The values guide how we write. They are not claims to print: "private" does not allow "no tracking" (see "Do not claim").

## How to write the name

- In a sentence: **Shoonaya**. Never "Shoonaya Sanctuary", "the Shoonaya App" or "Shoonaya- Find your Infinite".
- Where the page has its own place for a tagline (Product Hunt, Facebook, LinkedIn, YouTube): the name is **Shoonaya**.
- Where the name is the main place people see the brand (store titles, the Instagram name, a browser tab):
  **Shoonaya: Find Your Infinite**. Colon, no space before it, capitals, no full stop. 28 characters.
- The homepage's title in search: **Shoonaya: Find Your Infinite | Panchang & Sacred Days**. Nobody searches for the signature, so it also says what this is.
  Other pages put their topic first: "Ekadashi 2027 Dates | Shoonaya".
- As a line of its own: **Find your infinite.** Small letters and a full stop.
- In art: the emblem with SHOONAYA in spaced capitals.

## Ready to paste

**One line** (61 characters)
> Know when tomorrow is sacred. Festivals, Panchang, japa and more.

**Search and share description** (used on the website and in link previews)
> Know when tomorrow is sacred. Festival and vrat reminders, Panchang for your city, japa and daily practice for Hindu, Sikh, Buddhist and Jain traditions.

**What is Shoonaya?** (answers, FAQs, press, "about" boxes)
> Shoonaya is an app for sacred days and daily practice. It reminds you before a festival or vrat, shows the Panchang for the city you set, and gives you a japa mala, a daily verse, Live Darshan and stories. Hindu, Sikh, Buddhist and Jain practice each have their own experience.

**Inviting a friend**
> Join me on Shoonaya. Know when tomorrow is sacred: festival and vrat reminders, Panchang, japa and a daily verse in one calm place.

**Longer line for videos and long posts**
> Your phone remembers every meeting. Shoonaya remembers the sacred days.

**Product Hunt tagline** (limit 60)
> Know when tomorrow is sacred: festivals, Panchang & japa

**Product Hunt description**
> Know when tomorrow is sacred. Festival and vrat reminders, a calendar for the city you set, a japa mala, a daily verse and Live Darshan in one calm place. Hindu, Sikh, Buddhist and Jain practice each have their own experience. Find your infinite.

**Stores**

| Field | Text |
|---|---|
| Title / name (30) | Shoonaya: Find Your Infinite |
| Apple subtitle (30) | Panchang, Japa & Sacred Days |
| Google Play short description (80) | Know when tomorrow is sacred. Festival reminders, Panchang, japa & daily verse. |
| First line of the full description | Know when tomorrow is sacred. |
| Google Play banner, share picture | Emblem + SHOONAYA, "Find your infinite." small and italic right under the name, then "Know when tomorrow is sacred." large |
| Apple header and search picture | Emblem + SHOONAYA + "Know when tomorrow is sacred." |

Social bios, captions and the "Tomorrow is ..." post series are in the app repository: `docs/growth/SOCIAL_COPY.md`.

## How it sounds

Calm, clear, warm and specific. Short words. Speak to one person. Say what they get, not how special we are.

| Write | Not |
|---|---|
| Know when a vrat is coming. | Experience the timeless depth of dharmic living. |
| The Panchang for your city. | High-precision astronomical ephemeris. |
| Count your japa, one round at a time. | Elevate your spiritual journey. |

- Balance the reminders with the rest: Panchang, japa, a daily verse, Live Darshan, stories, quiz, Pathshala.
- Name the four traditions separately. Never blend them, and never let one stand for all.
- Never invent scripture, a quotation, a date, a review, a user number or a founder quote.

## Retired: do not use

| Retired | Use |
|---|---|
| "A daily spiritual sanctuary for sacred time, practice, and connection" and every "spiritual sanctuary" line about Shoonaya | The promise, or the search description |
| "Ancient foundation, modern doorway" | Find your infinite. |
| "Your daily path to sadhana" | The promise |
| "Rooted in tradition. At home in your life." | The promise |
| "Meditation and spiritual learning for everyday life" | The Product Hunt tagline |
| "Spiritual companion" about the app | "App for sacred days and daily practice" |
| "To the next generation", "timeless", "authentic", "distraction-free" as selling words | Say what the feature does |

**"Sanctuary" is still fine as the name of a real thing**: The Sanctuary Journal, a Sanctuary backdrop, Family Sanctuary, a
temple's sanctuary. It is not a description of Shoonaya. Dharma Mitra, the assistant, may be called a companion.

## Do not claim

- **Ad-free, no ads, no tracking.** The website can load Google ads and analytics for a visitor who agrees.
- **On iPhone, iOS or the App Store**, until the store page opens. Google Play is live.
- **"Wherever you are."** Reminders follow the city a member saved, not their phone.
- "Most accurate", "verified by a council", "all stories sourced", download numbers or ratings.

The full list of what may be said is `src/lib/marketing/diaspora/claims.ts`.

## Keeping it this way

- A test fails if a retired line returns: `src/lib/marketing/brand-voice.test.ts` here, and an ESLint rule in the app.
- To change a line, the founder decides; then change this file, `src/lib/brand.ts`, the raw HTML in `public/landing.html`
  and the app's `lib/brand.ts` together.
- Hindi and Punjabi versions of the promise do not exist yet. Show the English line until a native speaker has written one.
