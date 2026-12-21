/**
 * Public Panchatantra story pages (/stories/panchatantra).
 *
 * One source of truth: the same canonical content the Native app is generated from.
 * Title and moral come from katha-library.ts; the six-paragraph English and Hindi text
 * comes from packages/dharma-rules/src/stories/panchatantra-expanded.json. Nothing is
 * copied or rewritten here.
 *
 * Only stories listed in PUBLIC_PANCHATANTRA_IDS are public. The library holds 98; the
 * expanded text is a Shoonaya retelling whose review status is
 * "structure_verified_names_pending_review" (84 of 98 entries add classical names that were
 * never checked against a source). A story may be listed only if it adds none:
 * panchatantra-public.test.ts fails if an id is listed that scripts/panchatantra-new-name-flags.json
 * flags, so widening the list is a deliberate, reviewed change.
 *
 * Pages state that the text is a retelling, never a translation (docs/PANCHATANTRA_CANONICAL_SOURCE_PLAN.md,
 * section 3).
 *
 * Artwork: the Native storybook illustrations (assets/panchatantra, one scene per paragraph) are served
 * for the stories that have a full set, copied byte for byte into public/images/panchatantra/<slug>/.
 * The founder stated on 2026-11-03 that they were generated with Google's image models and may be used;
 * that statement is the whole rights record, there is no licence document (PANCHATANTRA_CANONICAL_SOURCE_PLAN.md,
 * section 7). A story with no illustration set shows none: scenes are never borrowed from another story,
 * and a set whose size does not match the paragraphs is dropped rather than shown out of step.
 */

import expandedDoc from '../../packages/dharma-rules/src/stories/panchatantra-expanded.json';
import { ALL_KATHAS } from '@/lib/katha-library';

export const PANCHATANTRA_HUB_PATH = '/stories/panchatantra';
export const SITE_ORIGIN = 'https://www.shoonaya.com';

/**
 * Listed on the founder's instructions (14 name-clean stories on 2026-11-03 + 62 clean
 * source-aligned titles approved on 2026-12-11/14). The remaining 22 stories (7 brand/SafeSearch-sensitive,
 * 13 recently renamed, and 2 with unverified invented names) stay held.
 */
export const PUBLIC_PANCHATANTRA_IDS = [
  'panchatantra-crane-and-crab',
  'panchatantra-dharmabuddhi-papabuddhi',
  'panchatantra-self-sacrificing-dove',
  'panchatantra-lion-and-the-ram',
  'panchatantra-farmers-wife',
  'panchatantra-dog-who-went-abroad',
  'panchatantra-butter-blinded-brahman',
  'panchatantra-monk-who-left-his-body-behind',
  'panchatantra-girl-who-married-a-snake',
  'panchatantra-credulous-fiend',
  'panchatantra-snake-in-princes-belly',
  'panchatantra-pert-hen-sparrow',
  'panchatantra-jackal-who-killed-no-elephants',
  'panchatantra-remedy-worse-than-disease',
  'panchatantra-lion-and-rabbit',
  'panchatantra-monkey-and-crocodile',
  'panchatantra-blue-jackal',
  'panchatantra-brahmin-and-crooks',
  'panchatantra-crows-and-cobra',
  'panchatantra-talkative-tortoise',
  'panchatantra-mongoose-and-child',
  'panchatantra-two-fish-and-frog',
  'panchatantra-bird-with-two-heads',
  'panchatantra-merchant-and-iron-balance',
  'panchatantra-lion-mouse-and-cat',
  'panchatantra-jackal-and-drum',
  'panchatantra-dove-king-and-net',
  'panchatantra-mice-and-elephants',
  'panchatantra-greedy-jackal',
  'panchatantra-heron-and-fish',
  'panchatantra-sparrow-and-elephant',
  'panchatantra-owl-and-crows',
  'panchatantra-moon-lake-rabbits',
  'panchatantra-weaver-as-vishnu',
  'panchatantra-four-friends',
  'panchatantra-cat-as-judge',
  'panchatantra-donkey-and-jackal',
  'panchatantra-snake-and-frogs',
  'panchatantra-camel-bell',
  'panchatantra-potter-as-warrior',
  'panchatantra-greedy-brahmin-dream',
  'panchatantra-clever-hare-and-elephant',
  'panchatantra-sage-and-mouse',
  'panchatantra-lion-and-bull',
  'panchatantra-monk-and-jackal',
  'panchatantra-lion-makers',
  'panchatantra-hunter-and-pigeons',
  'panchatantra-raven-and-swan',
  'panchatantra-three-fish',
  'panchatantra-mother-shandilees-bargain',
  'panchatantra-self-defeating-forethought',
  'panchatantra-spots-captivity',
  'panchatantra-four-treasure-seekers',
  'panchatantra-hundred-wit-thousand-wit-single-wit',
  'panchatantra-musical-donkey',
  'panchatantra-unforgiving-monkey',
  'panchatantra-fiend-who-washed-his-feet',
  'panchatantra-ungrateful-wife',
  'panchatantra-how-birds-picked-a-king',
  'panchatantra-snake-and-the-ants',
  'panchatantra-snake-who-paid-cash',
  'panchatantra-unsocial-swans',
  'panchatantra-brahman-thief-and-ghost',
  'panchatantra-gullible-carpenter',
  'panchatantra-mouse-maid-made-mouse',
  'panchatantra-cave-that-talked',
  'panchatantra-wedge-pulling-monkey',
  'panchatantra-merchant-strong-tooth',
  'panchatantra-jackal-at-ram-fight',
  'panchatantra-weavers-wife',
  'panchatantra-ungrateful-man',
  'panchatantra-lion-and-the-carpenter',
  'panchatantra-plover-who-fought-the-ocean',
  'panchatantra-shrewd-old-gander',
  'panchatantra-smart-the-jackal',
  'panchatantra-unteachable-monkey',
] as const;

export type PanchatantraLang = 'en' | 'hi';

export interface PanchatantraScene {
  src: string;
  width: number;
  height: number;
  alt: string;
  altHi: string;
}

export interface PublicPanchatantraStory {
  id: string;
  slug: string;
  title: string;
  titleHi: string;
  moral: string;
  moralHi: string;
  portrait: string;
  durationMin: number;
  body: string[];
  bodyHi: string[];
  /** One scene per paragraph, in reading order; empty when the story has no illustration set. */
  scenes: PanchatantraScene[];
}

interface ExpandedEntry {
  id: string;
  portrait: string;
  durationMin: number;
  body: string[];
  bodyHi: string[];
}

export const RETELLING_NOTICE: Record<PanchatantraLang, string> = {
  en: 'A Shoonaya retelling of a classic Panchatantra fable. It is not a translation of any single edition.',
  hi: 'यह पंचतंत्र की एक प्रसिद्ध कथा का Shoonaya द्वारा किया गया पुनर्कथन है, किसी एक संस्करण का अनुवाद नहीं।',
};

interface ArtworkSet {
  /** Folder under public/images/panchatantra/, files 1.webp .. N.webp. */
  dir: string;
  width: number;
  height: number;
  alt: string[];
  altHi: string[];
}

/**
 * Scene descriptions for the illustration sets. Each list is in paragraph order. The Dharmabuddhi
 * descriptions follow docs/artwork/panchatantra-storybook/dharmabuddhi-papabuddhi.md in the Native
 * repository; the Crane and Crab ones were written from looking at the six images.
 * panchatantra-self-sacrificing-dove: six handcrafted 3D clay-animation scenes generated 2026-11-12.
 * panchatantra-lion-and-the-ram: six handcrafted 3D clay-animation scenes generated 2026-11-12.
 * panchatantra-farmers-wife: six handcrafted 3D clay-animation scenes generated 2026-11-12.
 * panchatantra-dog-who-went-abroad: six handcrafted 3D clay-animation scenes generated 2026-11-12.
 * panchatantra-butter-blinded-brahman: six handcrafted 3D clay-animation scenes generated 2026-11-12.
 * panchatantra-monk-who-left-his-body-behind: six handcrafted 3D clay-animation scenes generated 2026-11-12/14.
 * panchatantra-girl-who-married-a-snake: six handcrafted 3D clay-animation scenes generated 2026-11-14.
 * panchatantra-credulous-fiend: six handcrafted 3D clay-animation scenes from mobile storybook assets.
 * panchatantra-snake-in-princes-belly: six handcrafted 3D clay-animation scenes from mobile storybook assets.
 * panchatantra-pert-hen-sparrow: six handcrafted 3D clay-animation scenes from mobile storybook assets.
 * panchatantra-jackal-who-killed-no-elephants: six handcrafted 3D clay-animation scenes from mobile storybook assets.
 * panchatantra-remedy-worse-than-disease: six handcrafted 3D clay-animation scenes generated 2026-11-14.
 */
const ARTWORK: Record<string, ArtworkSet> = {
  'panchatantra-crane-and-crab': {
    dir: 'crane-and-crab',
    width: 1376,
    height: 774,
    alt: [
      'An old crane with dull feathers stands at the edge of a woodland lake, looking down at the fish swimming below.',
      'The crane stands still on one leg with his beak raised, while a red crab watches from the grass and the fish gather near the bank.',
      'The crane spreads a wing and lets a tear run down his beak as he speaks sadly to the fish, with the crab beside him.',
      'The crane stretches a wing toward the fish crowded together in the water, telling them of a mountain lake far away.',
      'The crab raises a claw from a rock toward the crane, who stands over him with his wings spread.',
      'The crane flies over a rocky ridge with the crab gripping his neck, above a heap of fish bones.',
    ],
    altHi: [
      'एक बूढ़ा बगुला, जिसके पंख फीके पड़ चुके हैं, सरोवर के किनारे खड़ा पानी में तैरती मछलियों को देख रहा है।',
      'बगुला एक टांग पर चुपचाप खड़ा है और चोंच ऊपर उठाए है; घास में बैठा लाल केकड़ा देख रहा है और मछलियाँ किनारे के पास जमा हैं।',
      'बगुला पंख फैलाकर दुखी स्वर में मछलियों से बात करता है और उसकी चोंच पर आँसू बह रहा है; पास में केकड़ा है।',
      'बगुला पानी में सिमटी मछलियों की ओर पंख बढ़ाकर उन्हें दूर के पहाड़ी सरोवर के बारे में बताता है।',
      'केकड़ा चट्टान पर बैठा बगुले की ओर पंजा उठाता है, और बगुला पंख फैलाए उसके ऊपर खड़ा है।',
      'बगुला केकड़े को गर्दन से चिपकाए पथरीली पहाड़ी के ऊपर उड़ रहा है, नीचे मछलियों की हड्डियों का ढेर है।',
    ],
  },
  'panchatantra-dharmabuddhi-papabuddhi': {
    dir: 'dharmabuddhi-papabuddhi',
    width: 1376,
    height: 768,
    alt: [

      'Two merchant companions walk a dusty trade road beside an ox cart: Dharmabuddhi, smiling in a plain cream dhoti and holding a pot of gold coins, and Papabuddhi, sly in rust-maroon robes and a turban.',
      'Under the roots of a great banyan tree, Dharmabuddhi lowers the pot of gold into a pit while Papabuddhi points and persuades.',
      'At midnight under the banyan tree, Papabuddhi digs up the pit by lantern light and stuffs gold coins into a sack, glancing nervously over his shoulder.',
      'In a stone-pillared court, Papabuddhi makes dramatic accusations while Dharmabuddhi stands calmly with joined hands before the elder judges.',
      'At dusk Papabuddhi helps his frail, white-bearded father into the hollow of the banyan tree and coaches him to speak as a tree spirit.',
      'In the morning light smoke pours from the hollow of the banyan trunk beside a pile of dry brush; the coughing old father crawls out as guards take hold of a frightened man and villagers look on.',
    ],
    altHi: [
      'दो व्यापारी मित्र बैलगाड़ी के पास धूल भरे व्यापार-मार्ग पर चल रहे हैं: सादी क्रीम धोती में मुस्कुराते धर्मबुद्धि के हाथ में सोने के सिक्कों का घड़ा है, और जंग-लाल वस्त्र व पगड़ी में चालाक पापबुद्धि साथ चल रहा है।',
      'विशाल बरगद की जड़ों के नीचे धर्मबुद्धि सोने का घड़ा गड्ढे में रख रहा है, और पापबुद्धि उँगली से इशारा कर उसे मना रहा है।',
      'आधी रात को बरगद के नीचे पापबुद्धि लालटेन की रोशनी में गड्ढा खोदकर सिक्के बोरे में भर रहा है और घबराकर पीछे देख रहा है।',
      'पत्थर के खंभों वाली न्यायसभा में पापबुद्धि नाटकीय आरोप लगा रहा है, और धर्मबुद्धि हाथ जोड़े शांत खड़ा है।',
      'संध्या के समय पापबुद्धि अपने दुर्बल, श्वेत-दाढ़ी वाले पिता को बरगद के खोखले तने में बिठा रहा है और उन्हें वृक्ष-देवता की तरह बोलना सिखा रहा है।',
      'सुबह की रोशनी में बरगद के खोखले तने से धुआँ उठ रहा है और पास में सूखी झाड़ियों का ढेर है; खाँसते हुए बूढ़े पिता बाहर रेंग रहे हैं, सैनिकों ने एक घबराए आदमी को पकड़ रखा है और गाँव वाले देख रहे हैं।',
    ],
  },
  'panchatantra-lion-and-the-ram': {
    dir: 'lion-and-the-ram',
    width: 1376,
    height: 768,
    alt: [
      'A colossal shaggy domestic ram with massive curled horns stands on a ridge in a lush jungle, his thick matted fleece bristling, surveying the valley below.',
      'A formidable clay-modelled lion pauses on his forest patrol, startled and wide-eyed, staring up at the strange horned beast silhouetted on the ridge above.',
      'The lion crouches behind dense undergrowth, peering through leaves with a nervous, uncertain expression at the enormous ram who gazes calmly ahead.',
      'The lion shadows the ram through the dappled forest, hidden in the bushes, his predatory instincts warring with hesitation as he studies the massive creature.',
      'In a sun-dappled clearing, the ram kneels and peacefully nibbles meadow grass, chewing with slow bovine placidity and bleating softly in mild satisfaction.',
      'The lion leaps from the thicket with a thunderous roar, striking the ram down with one powerful paw, the jungle floor scattered with golden grass around them.',
    ],
    altHi: [
      'एक विशालकाय घुमावदार सींगों वाला मेंढा हरे-भरे जंगल में ऊंचे टीले पर खड़ा है, उसका मोटा उलझा ऊन कांटों की तरह खड़ा है और वह घाटी की ओर देख रहा है।',
      'एक बलशाली मिट्टी के मेंढे से बने सिंह अपनी वन-गश्त के दौरान रुकता है, चकित और चौड़ी आंखों से ऊपर टीले पर खड़े उस विचित्र सींग वाले प्राणी को देखता है।',
      'सिंह घने झाड़ी के पीछे छिपकर, पत्तों के बीच से घबराई और असमंजस भरी नजरों से उस विशाल मेंढे को देखता है जो शांत भाव से आगे निहारता है।',
      'सिंह झाड़ियों में छिपते हुए छाया की तरह मेंढे के पीछे-पीछे छाया-छनी हुई वन में चलता है, उसकी शिकारी प्रवृत्ति और हिचकिचाहट में द्वंद्व चल रहा है।',
      'धूप से नहाई हुई एक खुली जगह में मेंढा घुटने टेककर शांति से घास चर रहा है, धीमी गाय जैसी शांति से चबाते हुए हल्की-सी "में-में" कर रहा है।',
      'सिंह झाड़ी से जोरदार दहाड़ के साथ कूदता है और एक शक्तिशाली पंजे से मेंढे को धराशायी कर देता है, उनके आसपास जंगल की जमीन पर सुनहरी घास बिखरी हुई है।',
    ],
  },
  'panchatantra-farmers-wife': {
    dir: 'farmers-wife',
    width: 1376,
    height: 768,
    alt: [
      'An aged, kind-faced clay farmer toils in his sunlit field while inside the farmhouse his restless young wife gazes longingly out the window, her expression bored and dissatisfied.',
      'A silver-tongued clay rogue leans over a village well whispering sweet promises to the young wife, whose eyes gleam with greedy excitement as she clutches a casket of gold coins.',
      'Under a spreading banyan tree at crimson dawn, the wife and rogue set off in haste through backwaters and dense groves, the wife carrying a heavy casket of gold and jewels.',
      'At the edge of a broad turbulent river the rogue gestures persuasively, convincing the trusting wife to hand over her heavy bundle of gold and garments before he swims across.',
      'On the far bank the rogue turns and gives a mocking salute, then vanishes laughing into the jungle, leaving the shivering, stripped wife alone and destitute on the muddy bank.',
      'A female jackal stands between dropped meat on the ground and a fish splashing back into the river, while the humiliated wife watches from the bank as a vulture swoops down on the meat.',
    ],
    altHi: [
      'एक वृद्ध, भोले-भाले मिट्टी के किसान अपने धूप से नहाए खेत में कठिन परिश्रम कर रहे हैं, जबकि अंदर खेत के घर में उनकी चंचल युवती पत्नी उकताई हुई खिड़की से बाहर ताक रही है।',
      'एक चिकनी-चुपड़ी बोलने वाला मिट्टी का ठग गांव के कुएं पर झुककर युवती से मीठे वादे फुसफुसा रहा है, जिसकी आंखें सोने के सिक्कों से भरे घड़े को पकड़े हुए लालच से चमक रही हैं।',
      'लाल भोर में एक विशाल बरगद के नीचे, पत्नी और ठग सोने और गहनों की भारी पोटली लेकर तेज़ी से पिछवाड़े और घने झुरमुट से निकल रहे हैं।',
      'एक चौड़ी उफनती नदी के किनारे ठग इशारे से समझा रहा है, और विश्वास करने वाली पत्नी तैरकर पार जाने से पहले अपनी सोने और कपड़ों की भारी पोटली सौंप रही है।',
      'दूसरे किनारे पर ठग मुड़कर व्यंग्यपूर्ण सलाम करता है, फिर हंसते हुए जंगल में गायब हो जाता है, और कांपती, नग्न पत्नी कीचड़ भरे किनारे पर अकेली और लुटी-पिटी खड़ी रह जाती है।',
      'एक सियारिन ज़मीन पर गिरे मांस और नदी में वापस उछलती मछली के बीच खड़ी है, जबकि अपमानित पत्नी किनारे से देख रही है और एक गिद्ध मांस पर झपट्टा मार रहा है।',
    ],
  },
  'panchatantra-dog-who-went-abroad': {
    dir: 'dog-who-went-abroad',
    width: 1376,
    height: 768,
    alt: [
      'A thin, dusty clay dog named Spot stands in a parched cracked-earth village, his ribs showing, surrounded by empty granaries and leafless trees under a blazing sun.',
      'Spot the clay dog treks through mountain passes and dense woods, surviving on dry roots, until he spots the gleaming skyline of a prosperous coastal city ahead.',
      'Inside a wealthy merchant\'s pantry, a plump glossy-coated Spot feasts joyfully on butter cakes, roasted venison and sweetmeats as golden lamplight fills the kitchen.',
      'Outside in sunny thoroughfares, packs of snarling local clay dogs surround a frightened Spot with bared fangs, chasing him through the streets simply for being a stranger.',
      'Spot sits alone in a shadowy alley, nursing bleeding ear wounds, reflecting with a philosophical expression while stray dogs howl in the sunlit street beyond.',
      'Back in his native drought-stricken village, a lean but content Spot is surrounded by his eager, thin canine kin who listen to his tale with wide curious eyes.',
    ],
    altHi: [
      'एक पतला, धूल भरा मिट्टी का कुत्ता चित्रांगद सूखी और फटी धरती वाले गांव में खड़ा है, उसकी पसलियाँ दिख रही हैं, चारों ओर खाली अन्नभंडार और तेज धूप में पत्तीहीन पेड़ हैं।',
      'मिट्टी का चित्रांगद पहाड़ी दर्रों और घने जंगलों से होते हुए यात्रा कर रहा है, सूखी जड़ें खाकर जीवित है, और आगे एक समृद्ध तटीय नगर की चमकती रूपरेखा दिख रही है।',
      'एक धनी व्यापारी के भंडारगृह में, हृष्ट-पुष्ट और चमकीले बालों वाला चित्रांगद सुनहरे दीपक की रोशनी में घी-रोटी, भुना मांस और मिठाइयाँ खुशी से खा रहा है।',
      'धूप में नहाई सड़कों पर, स्थानीय मिट्टी के कुत्तों के झुंड दाँत दिखाते हुए डरे हुए चित्रांगद को घेर लेते हैं और सिर्फ परदेसी होने के कारण उसे गलियों में खदेड़ते हैं।',
      'चित्रांगद एक अंधेरी गली में अकेला बैठकर खून से भरे घायल कान सहला रहा है, दार्शनिक भाव से सोच रहा है, जबकि परे सड़क पर आवारा कुत्ते धूप में गुर्रा रहे हैं।',
      'अपने सूखे और अकाल-पीड़ित गांव में वापस लौटे दुबले पर संतुष्ट चित्रांगद को उसके उत्सुक, पतले कुत्ते-बंधु चारों ओर से घेरकर बड़ी-बड़ी आँखों से उसकी कहानी सुन रहे हैं।',
    ],
  },
  'panchatantra-self-sacrificing-dove': {
    dir: 'self-sacrificing-dove',
    width: 1376,
    height: 768,
    alt: [
      'A stern-faced clay fowler carrying nets, limed twigs and an iron-shod club stalks through a primeval forest while small birds flee in alarm.',
      'In a violent twilight monsoon storm with lightning and torrential rain, the soaked, shivering fowler huddles beneath a towering banyan tree.',
      'Perched on a sheltered banyan bough in the dark storm, a devoted male clay dove looks down anxiously, mourning his missing mate.',
      'From inside a woven wicker cage hanging at the hunter\'s belt below, the captured female dove calls up, urging her mate to honor the freezing stranger as a guest.',
      'The male dove gathers dry twigs and fans an ember into a warm roaring campfire beneath the banyan tree to shelter the shivering fowler.',
      'With serene devotion, the male dove bows and flies into the flames to feed his guest; stunned with remorse, the hunter smashes his nets and frees the captive mate.',
    ],
    altHi: [
      'जाल, लाठी और तीर लिए एक कठोर चेहरे वाला मिट्टी का बहेलिया घने प्राचीन वन में चल रहा है और छोटे पक्षी भय से उड़ रहे हैं।',
      'बिजली और मूसलाधार वर्षा वाले भयंकर तूफान की संध्या में भीगा और कांपता हुआ बहेलिया एक विशाल वटवृक्ष के नीचे शरण लेता है।',
      'तूफानी रात में वटवृक्ष की सुरक्षित शाखा पर बैठा एक निष्ठावान नर कपोत अपनी खोई संगिनी की प्रतीक्षा में व्याकुल होकर नीचे देख रहा है।',
      'नीचे शिकारी की कमर से लटके बेंत के पिंजरे के भीतर से बंदी मादा कपोती ऊपर पुकार कर अपने पति से ठिठुरते अतिथि का सत्कार करने को कहती है।',
      'नर कपोत सूखी टहनियां बटोरता है और कांपते बहेलिए को गर्माहट देने के लिए वटवृक्ष के नीचे एक धधकती आग जलाता है।',
      'परम समर्पण से नर कपोत अतिथि के भोजन हेतु अग्नि में प्रवेश करता है; पश्चाताप से अभिभूत बहेलिया अपना जाल तोड़कर मादा कपोती को मुक्त कर देता है।',
    ],
  },
  'panchatantra-butter-blinded-brahman': {
    dir: 'butter-blinded-brahman',
    width: 1376,
    height: 768,
    alt: [
      'In a temple town kitchen, a scheming young wife prepares rich buttered cakes and sweets in a covered basket while her easygoing Brahman husband Theodore watches fondly.',
      'Asked about the basket of sweets, the deceitful wife serenely tells Theodore she is taking secret offerings to the forest goddess temple for his long life.',
      'Hidden behind the stone statue in the forest shrine, Theodore watches his wife offer the sweets and pray aloud for him to go blind so she can meet her lover freely.',
      'Speaking in a deep resonant voice from behind the statue, Theodore tells his stunned wife to feed him rich butter, cream and ghee cakes daily for a month to blind him.',
      'Overjoyed at home, the wife feeds Theodore lavish buttered sweets while he pretends to lose his sight, groping along the walls after two weeks.',
      'Convinced he is blind, the wife invites her paramour to feast in daylight, until Theodore bolts the door and drives both out with a heavy wooden pestle.',
    ],
    altHi: [
      'एक मंदिर नगर की रसोई में एक कपटी युवती ढकी टोकरी में घी-मक्खन के मालपुए और मिष्ठान्न सजा रही है, जबकि उसका सीधा-सादा ब्राह्मण पति देवदत्त स्नेह से देख रहा है।',
      'मिष्ठान्न की टोकरी के बारे में पूछने पर, पत्नी शांत भाव से देवदत्त से कहती है कि वह उसकी दीर्घायु के लिए वनदेवी मंदिर में गुप्त नैवेद्य चढ़ाने जा रही है।',
      'वनदेवी के मंदिर में पाषाण प्रतिमा के पीछे छिपा देवदत्त देखता है कि उसकी पत्नी नैवेद्य चढ़ाकर उसके अंधे होने की प्रार्थना कर रही है ताकि वह प्रेमी से मिल सके।',
      'प्रतिमा के पीछे से गंभीर आवाज में देवदत्त कहता है कि एक महीने तक रोज़ मक्खन, मलाई और घी के मालपुए खिलाने से उसके पति की दृष्टि समाप्त हो जाएगी।',
      'वरदान समझकर पत्नी घर में देवदत्त को भरपूर घी-मक्खन खिलाती है और वह अंधे होने का नाटक करते हुए दीवारें टटोलकर चलने लगता है।',
      'पति को अंधा मानकर पत्नी दिनदहाड़े प्रेमी को भोजन पर बुलाती है, तभी देवदत्त द्वार बंद कर भारी मूसल से दोनों को पीटकर घर से बाहर खदेड़ देता है।',
    ],
  },
  'panchatantra-monk-who-left-his-body-behind': {
    dir: 'monk-who-left-his-body-behind',
    width: 1376,
    height: 768,
    alt: [
      'An enigmatic clay ascetic with matted hair and beads makes dramatic mystical gestures in the royal court, captivating King Fine-Chariot and the gathered citizens.',
      'The cunning ascetic leans in to whisper into the ear of the enthralled king, boasting that his soul ascends nightly to Indra\'s heavenly court.',
      'King Fine-Chariot sits in reverence at the ascetic\'s feet in the palace hall, completely neglecting his royal duties while ministers look on in distress.',
      'The sharp-minded prime minister, Counsellor Strong, returns from the borderlands in travel robes, observing the court\'s infatuation with quiet resolve.',
      'Counsellor Strong bows respectfully before King Fine-Chariot, calmly proposing a decisive test to verify the holy man\'s miraculous claims.',
      'Flames and orange embers engulf the locked wooden cell at night as royal soldiers pile straw at its base, while Counsellor Strong and the humbled king watch from the courtyard.',
    ],
    altHi: [
      'राजदरबार में जटाधारी संन्यासी रहस्यमयी मुद्रा में हाथ उठाकर ढोंग रच रहा है, और राजा सुमित्र व दरबारी मुग्ध होकर उसे देख रहे हैं।',
      'धूर्त संन्यासी राजा के कान में झुककर फुसफुसा रहा है और दावा कर रहा है कि उसकी आत्मा आधी रात को स्वर्ग में इंद्र की सभा में जाती है।',
      'राजा सुमित्र राजकाज भूलकर महल के कक्ष में संन्यासी के चरणों में हाथ जोड़े बैठा है, जबकि दरबारी चिंतित खड़े हैं।',
      'बुद्धिमान महामात्य दृढ़बुद्धि सीमांत से राजधानी लौटकर दरबार में ढोंगी का प्रभाव देखकर चुपचाप योजना बना रहा है।',
      'महामात्य दृढ़बुद्धि राजा सुमित्र के सामने हाथ जोड़कर संन्यासी की दैवीय शक्ति की परीक्षा लेने का शांत प्रस्ताव रख रहा है।',
      'रात के अंधेरे में बंद लकड़ी की कोठरी धू-धू कर जल रही है, सैनिक सूखी घास डाल रहे हैं, और महामात्य दृढ़बुद्धि व चकित राजा आंगन से देख रहे हैं।',
    ],
  },
  'panchatantra-girl-who-married-a-snake': {
    dir: 'girl-who-married-a-snake',
    width: 1376,
    height: 768,
    alt: [
      'Inside a candlelit havan chamber, a noble Brahman couple in white gaze in astonishment at a midwife holding a newborn baby black cobra swaddled in silk.',
      'A devoted Indian mother cradles a glistening black hooded cobra in an ornate wooden box, gently bathing it with sandalwood milk while the father watches.',
      'An elderly Brahman with a staff and bullock cart arrives at a friend\'s country estate, exchanging sacred water in a clay pot to seal his son\'s betrothal.',
      'A brave young bride in red and gold bridal attire stands resolute before a sacred fire beside an ornate wedding chest containing a giant black cobra, as guests gasp in shock.',
      'In a moonlit bedchamber filled with flowers, a glowing, handsome young prince stands beside the bed near a shriveled snakeskin, as the bride gazes in wonder.',
      'At dawn beside a blazing hearth, the overjoyed father casts the discarded snakeskin into golden flames, while the radiant prince and bride hold hands in celebration.',
    ],
    altHi: [
      'हवन कुंड के सामने बैठे ब्राह्मण दंपति आश्चर्यचकित होकर दाई के हाथों में रेशमी कपड़े में लिपटे नन्हे काले नाग-शिशु को देख रहे हैं।',
      'ममतामयी माता रेशमी संदूक में बैठे काले फनधारी नागदेव को चंदन मिश्रित दूध पिला रही है, जबकि पिता पास खड़े देख रहे हैं।',
      'यात्रा करते हुए वृद्ध ब्राह्मण अपने पुराने मित्र के द्वार पर पहुंचकर हाथ में जलपात्र लेकर विवाह का संकल्प पूरा कर रहे हैं।',
      'विवाह मंडप में पवित्र अग्नि के पास लाल जोड़े में सजी साहसी वधू विशाल फनधारी नाग के संदूक के पास दृढ़ता से खड़ी है, और बाराती चकित हैं।',
      'चांदनी से सजे शयनकक्ष में सुंदर दिव्य राजकुमार केंचुल के पास खड़ा है, और सेज पर बैठी वधू विस्मय से उसे देख रही है।',
      'प्रातःकाल हवन कुंड की प्रज्वलित लपटों में पिता सर्प की केंचुल डाल रहे हैं, और दिव्य राजकुमार व वधू हाथ थामे प्रसन्न खड़े हैं।',
    ],
  },
  'panchatantra-credulous-fiend': {
    dir: 'credulous-fiend',
    width: 1376,
    height: 768,
    alt: [
      'A fearsome clay demon perches in a gloomy cemetery tree near palace walls, glaring at a radiant princess protected inside a glowing magic mandala.',
      'Hovering outside a carved palace lattice window at dusk, the horned fiend grinds his teeth as he overhears the weeping princess speaking of Twilight.',
      'Inside dark royal stables, the fiend transforms into a sleek, muscular black stallion standing quietly in a hay stall.',
      'A cunning clay horse-thief in the shadows slips an iron bit into the disguised demon-stallion\'s mouth and mounts him with spurs.',
      'The disguised demon gallops at hurricane speed through moonlit wilderness in panic, while the terrified thief reaches up to grab an overhanging banyan root.',
      'Perched on a banyan branch, the quick-witted thief bites down hard on the monkey\'s tail as the gullible fiend flees in terror into the horizon.',
    ],
    altHi: [
      'श्मशान के अंधेरे वृक्ष पर बैठा भयानक राक्षस महल की ओर देख रहा है, जहां सुरक्षा-चक्र के भीतर राजकुमारी बैठी है।',
      'संध्या के समय महल की नक्काशीदार खिड़की के बाहर राक्षस कान लगाकर राजकुमारी की सांध्य-काल संबंधी बातें सुन रहा है।',
      'राजमहल के अंधेरे अस्तबल में राक्षस एक बलिष्ठ और चमकदार काले घोड़े का रूप धारण कर चुपचाप खड़ा है।',
      'अस्तबल में घुसा चतुर अश्व-चोर राक्षस-रूपी घोड़े के मुंह में लोहे की लगाम डालकर उस पर सवार हो रहा है।',
      'राक्षस-रूपी घोड़ा आंधी की गति से जंगल में भाग रहा है, और ऊपर लटकती बरगद की जटा पकड़कर चोर पेड़ पर चढ़ रहा है।',
      'बरगद की डाल पर बैठा चोर बंदर की पूंछ को दांतों से काट रहा है, और भयभीत मूर्ख राक्षस उल्टे पांव दूर भाग रहा है।',
    ],
  },
  'panchatantra-snake-in-princes-belly': {
    dir: 'snake-in-princes-belly',
    width: 1376,
    height: 768,
    alt: [
      'An emaciated, sickly clay prince rests weakly on a royal couch, withered by a black venomous serpent hidden inside his body.',
      'Disguised as a weary beggar outside a foreign temple, the ailing prince sits upon stone steps while citizens and royalty pass by.',
      'In the royal courtyard, an enraged king angrily weds his calm, dignified younger daughter to the frail beggar prince.',
      'The noble princess lovingly supports her feverish husband on a dusty forest road under a sweeping banyan tree.',
      'Hidden behind thickets, the princess watches two hooded black snakes arguing: one emerging from the sleeping prince\'s mouth, the other from an anthill.',
      'The restored, radiant prince embraces his clever wife beside the unburdened anthill and two uncovered clay pots overflowing with golden coins.',
    ],
    altHi: [
      'राजमहल में दुर्बल और पीला पड़ा बीमार राजकुमार खाट पर लेटा है, और उसके पेट में छिपा काला विषैला सर्प उसे सुखा रहा है।',
      'परदेसी राज्य के मंदिर की सीढ़ियों पर भिखारी बना बीमार राजकुमार बैठा है, जबकि दूर राजा अपनी दो पुत्रियों के साथ दिख रहा है।',
      'राजदरबार में क्रोधित राजा अपनी सत्यवादी छोटी राजकुमारी का विवाह नगर द्वार पर बैठे दुर्बल भिखारी राजकुमार से करा रहा है।',
      'धूल भरी पगडंडी पर राजकुमारी अपने बीमार पति को सहारा देकर दक्षिण की ओर ले जा रही है और बरगद की छांव में उसकी सेवा कर रही है।',
      'झाड़ियों के पीछे छिपी राजकुमारी देखती है कि सोते राजकुमार के मुंह से निकला सांप और बांबी का नाग आपस में विवाद कर रहे हैं।',
      'स्वस्थ और तेजस्वी बना राजकुमार अपनी बुद्धिमती पत्नी के साथ बांबी से निकले सोने के दो कलशों के पास मुस्कुराता हुआ खड़ा है।',
    ],
  },
  'panchatantra-pert-hen-sparrow': {
    dir: 'pert-hen-sparrow',
    width: 1376,
    height: 768,
    alt: [
      'Two industrious clay sparrows weave dried grass and moss into a cozy spherical nest on a sturdy fig tree branch.',
      'Under a purple winter storm with pouring rain, a shivering clay monkey perches beneath the sparrows\' warm nest.',
      'Drenched in cold rain, the miserable monkey huddles in a ball with chattering teeth on the wet tree limb.',
      'Peering from her warm woven nest, the smug hen-sparrow pokes her beak out to lecture the soaked monkey below.',
      'Narrowing his reddened eyes in fury, the shivering ape bares his teeth and growls up at the chattering bird.',
      'The enraged monkey rips the delicate sparrow nest into ragged shreds with his claws, scattering twigs as the birds flutter away in grief.',
    ],
    altHi: [
      'हिमालय के वटवृक्ष की डाल पर गौरैया का जोड़ा तिनकों और रुई से सुंदर गोल घोंसला बुन रहा है।',
      'मूसलाधार वर्षा और बर्फीले तूफान में गौरैया के सुरक्षित घोंसले के नीचे डाल पर भीगता बंदर बैठा है।',
      'ठंड से ठिठुरता, भीगा हुआ दयनीय बंदर दांत कटकटाते हुए डाल पर घुटने समेटे बैठा है।',
      'गर्म घोंसले से बाहर चोंच निकालकर घमंडी मादा गौरैया नीचे बैठे भीगते बंदर को उपदेश दे रही है।',
      'क्रोध से लाल आंखें किए भीगा बंदर दांत पीसकर ऊपर गौरैया को चुप रहने की चेतावनी दे रहा है।',
      'क्रोधित बंदर ने एक ही झपट्टे में सुंदर घोंसले को नोचकर तार-तार कर दिया और गौरैया रोती हुई उड़ गई।',
    ],
  },
  'panchatantra-jackal-who-killed-no-elephants': {
    dir: 'jackal-who-killed-no-elephants',
    width: 1376,
    height: 768,
    alt: [
      'A noble clay lion gently carries an orphaned baby jackal in his jaws through a rocky mountain wilderness toward his cave.',
      'Inside a warm rocky cavern, a mother lioness lovingly nurses the tiny gray jackal cub alongside her own two golden lion cubs.',
      'Three growing cubs tumble and play happily on the cave floor: two broad-shouldered young lions and one slender gray jackal.',
      'A giant wild elephant trumpets in the forest; two brave young lions crouch to attack while the terrified jackal turns and flees.',
      'Back at the cave, the two young lions laugh mockingly while the wounded jackal bristles his fur and bares his teeth in rage.',
      'In a quiet cave alcove, the affectionate lioness rests her paw on the jackal\'s head, gently revealing his true lineage before he walks into the sunset.',
    ],
    altHi: [
      'पर्वत की कंदरा के पास दयालु सिंह एक नन्हे अनाथ सियार-शिशु को अपने जबड़ों में कोमलता से दबाए गुफा की ओर ला रहा है।',
      'गुफा के भीतर ममतामयी सिंहनी अपने दो सिंह-शावकों के साथ नन्हे सियार के बच्चे को भी वात्सल्य से दूध पिला रही है।',
      'गुफा के फर्श पर दो बलिष्ठ सिंह-शावक और एक दुबला-पतला सियार का बच्चा सगे भाइयों की तरह खेलते हुए बड़े हो रहे हैं।',
      'जंगल में चिंघाड़ते विशाल हाथी को देखकर दो सिंह-शावक झपटने को तैयार हैं, जबकि भयभीत सियार पूंछ दबाकर भाग रहा है।',
      'गुफा में दोनों सिंह-शावक हंसकर सियार का उपहास उड़ा रहे हैं, और अपमानित सियार क्रोध से दांत किटकिटा रहा है।',
      'एकांत में बैठी सिंहनी सियार के सिर पर कोमल पंजा रखकर उसे उसके असली कुल का सत्य समझा रही है, और वह सिर झुकाए सुन रहा है।',
    ],
  },
  'panchatantra-remedy-worse-than-disease': {
    dir: 'remedy-worse-than-disease',
    width: 1376,
    height: 768,
    alt: [
      'White clay herons nest in the sweeping branches of an ancient banyan tree by a lotus pool, unaware of a black cobra glaring from a trunk hollow.',
      'Beside broken eggshells at the muddy pond edge, an elder heron droops in tears as a shrewd red crab scuttles up to question him.',
      'Hidden among water lilies and reeds, the sly red crab raises his claws with a sinister smirk, plotting the extermination of the herons.',
      'By the water\'s edge, the crafty crab gestures toward a distant hill burrow, persuading the foolish heron to lay a trail of fish to the tree.',
      'Following a trail of fresh fish morsels to the banyan roots, a fierce brown mongoose attacks and destroys the coiled black cobra.',
      'Having devoured the snake, the predatory mongoose creeps along tree branches into the canopy, terrorizing the screeching heron colony.',
    ],
    altHi: [
      'कमल-सरोवर के किनारे विशाल वटवृक्ष की डालों पर बगुले घोंसलों में बैठे हैं, और नीचे तने के कोटर से काला नाग निकल रहा है।',
      'टूटे अंडों के छिलकों के पास सरोवर के किनारे वृद्ध बगुला रो रहा है, और कीचड़ से निकलकर चतुर लाल केकड़ा उससे बात कर रहा है।',
      'कमल की पत्तियों और नरकट के बीच छिपा लाल केकड़ा चोंच वाले बगुलों के कुल का विनाश करने की कुटिल योजना बना रहा है।',
      'सरोवर के तट पर केकड़ा पहाड़ी की ओर इशारा कर सीधे-सादे बगुले को नेवले के बिल से पेड़ तक मछली की पंक्ति बिछाने का उपाय बता रहा है।',
      'मछलियों के टुकड़ों का पीछा करते हुए पेड़ की जड़ तक पहुंचा फुर्तीला भूरा नेवला फन फैलाए काले नाग को चीरकर मार रहा है।',
      'नाग को खाने के बाद भूरा नेवला वटवृक्ष की डालों पर चढ़कर घोंसलों में बैठे बगुलों और उनके बच्चों पर झपट रहा है।',
    ],
  },
};

export function panchatantraScenesFor(id: string, paragraphCount: number): PanchatantraScene[] {
  const set = ARTWORK[id];
  // A set that does not match the paragraphs one for one is dropped, never shown out of step.
  if (!set || set.alt.length !== paragraphCount || set.altHi.length !== paragraphCount) return [];
  return set.alt.map((alt, index) => ({
    src: `/images/panchatantra/${set.dir}/${index + 1}.webp`,
    width: set.width,
    height: set.height,
    alt,
    altHi: set.altHi[index],
  }));
}

export function panchatantraSlug(id: string): string {
  return id.replace(/^panchatantra-/, '');
}

export function panchatantraStoryPath(slug: string, lang: PanchatantraLang): string {
  return lang === 'hi' ? `${PANCHATANTRA_HUB_PATH}/${slug}/hi` : `${PANCHATANTRA_HUB_PATH}/${slug}`;
}

export function panchatantraStoryUrl(slug: string, lang: PanchatantraLang): string {
  return `${SITE_ORIGIN}${panchatantraStoryPath(slug, lang)}`;
}

function buildStory(id: string): PublicPanchatantraStory | undefined {
  const katha = ALL_KATHAS.find((k) => k.id === id);
  const expanded = (expandedDoc.entries as ExpandedEntry[]).find((e) => e.id === id);
  // A story is shown only when every field a reader sees exists in both languages.
  // Nothing is synthesised: a missing title, moral or paragraph hides the story.
  if (!katha || !expanded || !katha.titleHi || !katha.phalHi) return undefined;
  if (expanded.body.length === 0 || expanded.body.length !== expanded.bodyHi.length) return undefined;
  return {
    id,
    slug: panchatantraSlug(id),
    title: katha.title,
    titleHi: katha.titleHi,
    moral: katha.phal,
    moralHi: katha.phalHi,
    portrait: expanded.portrait,
    durationMin: expanded.durationMin,
    body: expanded.body,
    bodyHi: expanded.bodyHi,
    scenes: panchatantraScenesFor(id, expanded.body.length),
  };
}

/** The first scene as an absolute image for link previews and structured data; undefined without artwork. */
export function panchatantraCoverImage(
  story: PublicPanchatantraStory,
  lang: PanchatantraLang,
): { url: string; width: number; height: number; alt: string } | undefined {
  const scene = story.scenes[0];
  if (!scene) return undefined;
  return {
    url: `${SITE_ORIGIN}${scene.src}`,
    width: scene.width,
    height: scene.height,
    alt: lang === 'hi' ? scene.altHi : scene.alt,
  };
}

export function listPublicPanchatantraStories(): PublicPanchatantraStory[] {
  return PUBLIC_PANCHATANTRA_IDS.map(buildStory).filter(
    (story): story is PublicPanchatantraStory => story !== undefined,
  );
}

export function findPublicPanchatantraStory(slug: string): PublicPanchatantraStory | undefined {
  return listPublicPanchatantraStories().find((story) => story.slug === slug);
}

/** Resolves a deterministic daily story rotating across all published public stories. */
export function getStoryOfTheDay(date: Date = new Date()): PublicPanchatantraStory {
  const stories = listPublicPanchatantraStories();
  const illustrated = stories.filter((s) => s.scenes.length > 0);
  const pool = illustrated.length > 0 ? illustrated : stories;
  const dayOfYear = Math.floor(
    (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
      Date.UTC(date.getFullYear(), 0, 0)) /
      (24 * 60 * 60 * 1000),
  );
  const index = Math.abs(dayOfYear) % (pool.length || 1);
  return pool[index] || pool[0];
}

const PUBLIC_PANCHATANTRA_ID_SET = new Set<string>(PUBLIC_PANCHATANTRA_IDS);

/**
 * Returns the canonical public `/stories/panchatantra/<slug>` URL when a katha ID
 * is already published in the richer bilingual story library, avoiding duplicate
 * indexing against the shorter `/bhakti/katha/<id>` app-reader page.
 */
export function publicPanchatantraUrlForKathaId(kathaId: string): string | null {
  if (!PUBLIC_PANCHATANTRA_ID_SET.has(kathaId)) return null;
  return panchatantraStoryUrl(kathaId.replace(/^panchatantra-/, ''), 'en');
}
