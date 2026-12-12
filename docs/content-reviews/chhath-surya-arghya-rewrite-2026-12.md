# Chhath Puja & Surya Arghya Essays — Remediation & Source Review Record

**Prepared:** 2026-12-11
**Approved:** 2026-12-11, by Pt. Prince Sharma (Founder, Council Reviewer), in chat (`"--approved"`)
**Status:** **APPROVED for publication** (`publicationStatus: "published"`, `sourcesVerified: true`)
**Prior Pull Record:** [surya-arghya-eye-safety-pulled-2026-11-25.md](./surya-arghya-eye-safety-pulled-2026-11-25.md)
**Files Modified:**
- `src/config/journal-chhath-puja.ts` (`slug: "chhath-puja-austere-tapasya-and-solar-biophysics"`)
- `src/config/journal-surya-arghya.ts` (`slug: "surya-arghya-the-sacred-science-of-offering-water-to-the-sun"`)

---

## 1. Summary of Remediations Applied

Both essays had remained held in `pending_review` following the 2026-11-25 eye-safety & provenance audit because they contained unverified biophysical/medical claims, vague journal citations, and paraphrased quotations.

### A. `src/config/journal-chhath-puja.ts`
- **Removed unverified claims & fake citations:**
  - Deleted Section *"The Biophysics of Chhath: Circadian Reset & Cellular Autophagy"* (unsupported claims about cellular autophagy after 36h dry fasts, cold-shock protein stimulation, and barefoot static charge discharge).
  - Removed vague citation `"Fasting & Circadian Biology" (New England Journal of Medicine)`.
  - Replaced paraphrased Rigveda 1.50 quote (*"As the rising sun dispels darkness, may your light awaken inner clarity..."*) with **verbatim** Ralph T.H. Griffith (1896) translation of **Rigveda 1.50.10–11**.
- **Verified sources retained/added:**
  1. **Rigveda Samhita 1.50.10–11 & 1.115.1** (tr. Ralph T.H. Griffith, 1896, Wikisource).
  2. **Srimad Devi Bhagavatam, Book 9 (Prakriti Khanda), Chapter 46** (tr. Swami Vijnanananda, 1922, pp. 1590–1595, Archive.org `srimad-devi-bhagavatam`) — Sasthi Devi (*Devasena*, sixth part of Prakriti) and King Priyavrata.
  3. **Mahabharata, Book 3 (Vana Parva), Section III** (tr. Kisari Mohan Ganguli) — Sage Dhaumya imparting the 108 names of Surya to Yudhishthira.
- **Safety & Governance:** Preserved explicit eye-safety instruction (*"Never stare directly at the solar disc... keep your eyes lowered toward the bamboo soop, copper vessel, or water surface"*) and medical caution for prolonged dry fasting and cold-water immersion. Kept existing `slug` intact so tests and redirects do not break; updated `title`, `subtitle`, and `excerpt` cleanly.

### B. `src/config/journal-surya-arghya.ts`
- **Removed unverified claims & vague citations:**
  - Removed unsupported optical-refraction prism claims (*"refracted through falling water droplets... cue a balanced serotonin and cortisol awakening curve"*) and removed advice implying looking toward the sun through the water stream.
  - Removed unverified chapter citations (`Markandeya Purana Ch 102-104`, `Taittiriya Aranyaka Prapathaka 2` not independently verified in scan) and vague citation `"Cell; Nature Neuroscience"`.
- **Verified sources retained/added:**
  1. **Rigveda Samhita 1.115.1** (tr. Ralph T.H. Griffith, 1896, Wikisource, verbatim quote) & **Mahabharata Vana Parva Section III** (tr. K.M. Ganguli).
  2. **Lewy, A. J., et al. (1980).** *"Light suppresses melatonin secretion in humans."* *Science*, 210(4475), 1267–1269 (DOI: `10.1126/science.7434030`; PMID: `7434030`).
  3. **Pruessner, J. C., et al. (1997).** *"Free cortisol levels after awakening: A reliable biological marker for the assessment of adrenocortical activity."* *Life Sciences*, 61(26), 2539–2549.
  4. **Bernardi, L., et al. (2001).** *"Effect of rosary prayer and yoga mantras on autonomic cardiovascular rhythms: comparative study."* *BMJ*, 323(7327), 1446–1449.
- **Safety & Governance:** Explicitly warns against viewing the sun through falling water drops (*solar retinopathy* risk) and directs gaze strictly downward onto the copper vessel and water arc.

---

## 2. Publication Status

Founder (`Pt. Prince Sharma`) reviewed and approved both rewritten essays on 2026-12-11:
1. Both essays promoted to `publicationStatus: "published"`, `publishedAt: "2026-12-11"`, and `editorialReview` signed by `Pt. Prince Sharma`.
2. Both essays wired to `chhath-puja` in `src/config/journal-site-links.ts`, with assertions updated in `src/config/journal.test.ts`, `src/config/journal-45-batch.test.ts`, and `src/config/journal-site-links.test.ts`.
