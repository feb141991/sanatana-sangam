import { describe, expect, it } from "vitest";
import { suryaArghyaEssay } from "./journal-surya-arghya";
import { chhathPujaEssay } from "./journal-chhath-puja";
import { hinduGodsTrimurtiEssay } from "./journal-hindu-gods-trimurti";
import { whatIsHinduismEssay } from "./journal-what-is-hinduism";
import { durgaSaptashati32NamesEssay } from "./journal-durga-saptashati-32-names";
import { hanuman12NamesEssay } from "./journal-hanuman-12-names";
import { whatIsRashiEssay } from "./journal-what-is-rashi";
import { vishnuAndLakshmiEssay } from "./journal-vishnu-and-lakshmi";
import { shiva108NamesEssay } from "./journal-shiva-108-names";
import { shriKrishnaEssay } from "./journal-shri-krishna";
import { sriSuktamRigvedaEssay } from "./journal-sri-suktam-rigveda";
import { lordGaneshaEssay } from "./journal-lord-ganesha";
import { navadurgaNineFormsEssay } from "./journal-navadurga-nine-forms";
import { lordJagannathEssay } from "./journal-lord-jagannath";
import { vishwakarmaPujaEssay } from "./journal-vishwakarma-puja";
import { purattasiAndSantoshiMataEssay } from "./journal-purattasi-and-santoshi-mata";
import { journalDocumentTitle } from "@/lib/seo/geo-extractors";
import {
  findJournalEssay,
  getAllJournalEssays,
  getFeaturedJournalEssay,
  getRelatedEssays,
} from "./journal";

describe("journal publication gate", () => {
  it("enforces the publication gate across lists, lookups and related suggestions", () => {
    expect(findJournalEssay("unverified-draft-slug")).toBeUndefined();
    const approved = [suryaArghyaEssay, chhathPujaEssay];
    for (const essay of approved) {
      expect(essay.publicationStatus).toBe("published");
      expect(essay.editorialReview?.sourcesVerified).toBe(true);
      expect(findJournalEssay(essay.slug)?.slug).toBe(essay.slug);
      expect(getAllJournalEssays().some((item) => item.slug === essay.slug)).toBe(true);
    }
    for (const essay of getAllJournalEssays()) {
      expect(essay.publicationStatus).toBe("published");
      expect(essay.editorialReview?.sourcesVerified).toBe(true);
      for (const rel of getRelatedEssays(essay.slug, 100)) {
        expect(rel.publicationStatus).toBe("published");
        expect(rel.editorialReview?.sourcesVerified).toBe(true);
      }
    }
  });
  it("publishes the 14 approved SEO pillar essays with <=60 char titles", () => {
    const publishedBatch = [
      hinduGodsTrimurtiEssay,
      whatIsHinduismEssay,
      durgaSaptashati32NamesEssay,
      hanuman12NamesEssay,
      whatIsRashiEssay,
      vishnuAndLakshmiEssay,
      shiva108NamesEssay,
      shriKrishnaEssay,
      sriSuktamRigvedaEssay,
      lordGaneshaEssay,
      navadurgaNineFormsEssay,
      lordJagannathEssay,
      vishwakarmaPujaEssay,
      purattasiAndSantoshiMataEssay,
    ];
    for (const essay of publishedBatch) {
      expect(essay.publicationStatus).toBe("published");
      expect(essay.editorialReview?.sourcesVerified).toBe(true);
      expect(findJournalEssay(essay.slug)?.slug).toBe(essay.slug);
      expect(journalDocumentTitle(essay.title, essay.slug).length).toBeLessThanOrEqual(60);
    }
  });
  it("exposes verified, published essays through public readers", () => {
    const essays = getAllJournalEssays();
    // The two eye-safety essays remain withheld until their source review is complete.
    // Includes 80 prior + 14 Hindu + 12 Sikh/Jain/Buddhist approved on 2026-12-11.
    expect(essays.length).toBe(108);

    const mandirEssay = findJournalEssay("architecture-of-silence-ancient-mandirs");
    expect(mandirEssay).toBeDefined();
    expect(mandirEssay?.publicationStatus).toBe("published");
    expect(mandirEssay?.editorialReview?.sourcesVerified).toBe(true);

    const tithiEssay = findJournalEssay("the-global-tithi-discrepancy-astronomy-and-timezones");
    expect(tithiEssay).toBeDefined();
    expect(tithiEssay?.publicationStatus).toBe("published");
    expect(tithiEssay?.editorialReview?.sourcesVerified).toBe(true);

    const brahmaEssay = findJournalEssay("the-sacred-science-of-brahma-muhurta-astronomy-and-awakening");
    expect(brahmaEssay).toBeDefined();
    expect(brahmaEssay?.publicationStatus).toBe("published");
    expect(brahmaEssay?.editorialReview?.sourcesVerified).toBe(true);

    const ekadashiEssay = findJournalEssay("the-complete-ekadashi-parana-guide-shastric-rules-and-timing");
    expect(ekadashiEssay).toBeDefined();
    expect(ekadashiEssay?.publicationStatus).toBe("published");
    expect(ekadashiEssay?.editorialReview?.sourcesVerified).toBe(true);

    const karwaEssay = findJournalEssay("karwa-chauth-moonrise-astronomy-and-global-cities");
    expect(karwaEssay).toBeDefined();
    expect(karwaEssay?.publicationStatus).toBe("published");
    expect(karwaEssay?.editorialReview?.sourcesVerified).toBe(true);

    const makarEssay = findJournalEssay("makar-sankranti-astronomy-punya-kaal-and-uttarayana");
    expect(makarEssay).toBeDefined();
    expect(makarEssay?.publicationStatus).toBe("published");
    expect(makarEssay?.editorialReview?.sourcesVerified).toBe(true);

    const shivratriEssay = findJournalEssay("maha-shivratri-nishita-kaal-and-four-pahar-puja");
    expect(shivratriEssay).toBeDefined();
    expect(shivratriEssay?.publicationStatus).toBe("published");
    expect(shivratriEssay?.editorialReview?.sourcesVerified).toBe(true);

    const pradoshEssay = findJournalEssay("pradosh-vrat-twilight-window-and-shani-pradosham");
    expect(pradoshEssay).toBeDefined();
    expect(pradoshEssay?.publicationStatus).toBe("published");
    expect(pradoshEssay?.editorialReview?.sourcesVerified).toBe(true);

    const rahuEssay = findJournalEssay("rahu-kaal-and-choghadiya-astronomy-and-muhurta-science");
    expect(rahuEssay).toBeDefined();
    expect(rahuEssay?.publicationStatus).toBe("published");
    expect(rahuEssay?.editorialReview?.sourcesVerified).toBe(true);

    const navratriE = findJournalEssay("navratri-ghatasthapana-muhurta-and-nine-devi-forms");
    expect(navratriE).toBeDefined();
    expect(navratriE?.publicationStatus).toBe("published");
    expect(navratriE?.editorialReview?.sourcesVerified).toBe(true);

    const diwaliE = findJournalEssay("diwali-lakshmi-puja-sthira-lagna-and-dhanteras-astronomy");
    expect(diwaliE).toBeDefined();
    expect(diwaliE?.publicationStatus).toBe("published");
    expect(diwaliE?.editorialReview?.sourcesVerified).toBe(true);

    const janmashtamiE = findJournalEssay("sri-krishna-janmashtami-ashtami-vs-rohini-nakshatra");
    expect(janmashtamiE).toBeDefined();
    expect(janmashtamiE?.publicationStatus).toBe("published");
    expect(janmashtamiE?.editorialReview?.sourcesVerified).toBe(true);

    const ganeshE = findJournalEssay("ganesh-chaturthi-madhyahna-sthapana-and-chandra-darshan-dosha");
    expect(ganeshE).toBeDefined();
    expect(ganeshE?.publicationStatus).toBe("published");
    expect(ganeshE?.editorialReview?.sourcesVerified).toBe(true);

    const pitruE = findJournalEssay("pitru-paksha-and-mahalaya-ancestral-tarpan-science");
    expect(pitruE).toBeDefined();
    expect(pitruE?.publicationStatus).toBe("published");
    expect(pitruE?.editorialReview?.sourcesVerified).toBe(true);

    const suryaE = findJournalEssay("surya-arghya-the-sacred-science-of-offering-water-to-the-sun");
    expect(suryaE).toBeDefined();
    expect(suryaE?.publicationStatus).toBe("published");
    expect(suryaE?.editorialReview?.sourcesVerified).toBe(true);

    const tulsiE = findJournalEssay("tulsi-seva-shastric-rules-for-watering-and-plucking");
    expect(tulsiE).toBeDefined();
    expect(tulsiE?.publicationStatus).toBe("published");
    expect(tulsiE?.editorialReview?.sourcesVerified).toBe(true);

    const vastuE = findJournalEssay("home-mandir-vastu-direction-geometry-and-altar-setup");
    expect(vastuE).toBeDefined();
    expect(vastuE?.publicationStatus).toBe("published");
    expect(vastuE?.editorialReview?.sourcesVerified).toBe(true);

    const chalisaE = findJournalEssay("hanuman-chalisa-meaning-meter-and-astrological-protection");
    expect(chalisaE).toBeDefined();
    expect(chalisaE?.publicationStatus).toBe("published");
    expect(chalisaE?.editorialReview?.sourcesVerified).toBe(true);

    const sandhyaE = findJournalEssay("sandhyavandanam-cosmic-science-of-trisandhya-and-solar-meditation");
    expect(sandhyaE).toBeDefined();
    expect(sandhyaE?.publicationStatus).toBe("published");
    expect(sandhyaE?.editorialReview?.sourcesVerified).toBe(true);

    const japaE = findJournalEssay("mantra-japa-tulsi-vs-rudraksha-mala-and-meru-bead-rule");
    expect(japaE).toBeDefined();
    expect(japaE?.publicationStatus).toBe("published");
    expect(japaE?.editorialReview?.sourcesVerified).toBe(true);

    const karmaE = findJournalEssay("understanding-karma-sanchita-prarabdha-and-kriyamana");
    expect(karmaE).toBeDefined();
    expect(karmaE?.publicationStatus).toBe("published");
    expect(karmaE?.editorialReview?.sourcesVerified).toBe(true);

    const chhathE = findJournalEssay("chhath-puja-austere-tapasya-and-solar-biophysics");
    expect(chhathE).toBeDefined();
    expect(chhathE?.publicationStatus).toBe("published");
    expect(chhathE?.editorialReview?.sourcesVerified).toBe(true);

    const amavasyaE = findJournalEssay("amavasya-vs-purnima-navigating-lunar-polarities-and-consciousness");
    expect(amavasyaE).toBeDefined();
    expect(amavasyaE?.publicationStatus).toBe("published");
    expect(amavasyaE?.editorialReview?.sourcesVerified).toBe(true);

    const fastingE = findJournalEssay("dietary-purity-and-the-science-of-fasting-ayurvedic-autophagy");
    expect(fastingE).toBeDefined();
    expect(fastingE?.publicationStatus).toBe("published");
    expect(fastingE?.editorialReview?.sourcesVerified).toBe(true);

    const featured = getFeaturedJournalEssay();
    expect(featured).toBeDefined();
    expect(featured?.slug).toBe(essays[0].slug);

    const related = getRelatedEssays("architecture-of-silence-ancient-mandirs");
    expect(related.length).toBeGreaterThan(0);
  });
});
