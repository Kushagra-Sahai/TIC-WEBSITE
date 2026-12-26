import type { Destination } from '../types/travel';
import { MEDIA } from './media';

export const DESTINATIONS: Destination[] = [
  {
    id: 'dest-varanasi',
    slug: 'varanasi',
    name: 'Varanasi',
    region: 'Eastern Uttar Pradesh',
    tagline: 'Timeless riverfront ghats, silk heritage, and luminous evening aarti.',
    distanceFromVaranasi: 'Home Hub (0 km)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.heroVaranasi,
    hasDedicatedPhoto: true,
    overview:
      'Known historically as Kashi and Banaras, Varanasi stands among the world’s oldest continuously inhabited cities. Along the crescent curve of the sacred Ganges, stone steps descend past grand palaces, quiet temples, classical music lineages, and centuries-old silk-weaving quarters.',
    significance:
      'A revered pilgrimage capital and cultural heart of India, drawing travellers for sunrise boat rides, spiritual reflection, Banarasi cuisine, and timeless architecture.',
    attractions: [
      { name: 'Dashashwamedh Ghat', description: 'The main riverfront stage renowned for its synchronized twilight Ganga Aarti.' },
      { name: 'Shri Kashi Vishwanath Dham', description: 'Sacred Jyotirlinga temple linked directly to the Ganges through the restored heritage corridor.' },
      { name: 'Assi Ghat', description: 'Calm southern ghat beloved for early morning Subah-e-Banaras music and dawn walks.' },
      { name: 'Banaras Hindu University & New Vishwanath Temple', description: 'Expansive leafy campus hosting the marble temple and Bharat Kala Bhavan museum.' },
    ],
    travelTips: [
      'Schedule boat rides around sunrise (5:30–7:00 AM) for cool air and clear golden light.',
      'Vehicular traffic is restricted near central ghats; our chauffeurs drop guests at closest accessible points.',
      'Evenings during Dev Deepawali and winter months fill quickly—enquire well in advance.',
    ],
    relatedPackageSlugs: ['kashi-darshan-2n-3d', 'varanasi-prayagraj-ayodhya-triangle'],
  },
  {
    id: 'dest-ayodhya',
    slug: 'ayodhya',
    name: 'Ayodhya',
    region: 'Awadh, Uttar Pradesh',
    tagline: 'Sacred Nagara temple architecture and serene Saryu riverbanks.',
    distanceFromVaranasi: 'Approx. 220 km (4.5 – 5 hrs)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.ayodhyaTemple,
    hasDedicatedPhoto: true,
    overview:
      'Situated beside the tranquil Saryu River, Ayodhya is revered across India as the birthplace of Lord Rama. Thoughtfully revitalized heritage walkways, grand sandstone shrines, and calm ghat steps create an inspiring pilgrimage atmosphere.',
    significance:
      'One of India’s seven sacred cities (Sapta Puri), drawing families and devotees year-round for temple darshan, Ram Navami, and Deepotsav.',
    attractions: [
      { name: 'Shri Ram Janmabhoomi Mandir', description: 'Monumental Nagara-style carved sandstone temple complex anchoring the sacred city.' },
      { name: 'Hanuman Garhi', description: 'Historic hilltop temple traditionally visited prior to main darshan.' },
      { name: 'Kanak Bhawan', description: 'Gracefully adorned shrine known for devotional music and bright courtyard architecture.' },
      { name: 'Ram Ki Paidi & Saryu Ghat', description: 'Stepped riverfront ideal for reflective sunset walks and evening aarti.' },
    ],
    travelTips: [
      'Start early from Varanasi via the highway to reach before peak afternoon darshan queues.',
      'Carry minimal electronics when visiting main temple security zones.',
      'An overnight stay makes morning temple visits far calmer for senior travellers.',
    ],
    relatedPackageSlugs: ['ayodhya-dham-yatra-1n-2d', 'varanasi-prayagraj-ayodhya-triangle'],
  },
  {
    id: 'dest-prayagraj',
    slug: 'prayagraj',
    name: 'Prayagraj',
    region: 'Southern Uttar Pradesh',
    tagline: 'The sacred Triveni Sangam where timeless rivers converge.',
    distanceFromVaranasi: 'Approx. 125 km (2.5 – 3 hrs)',
    bestTimeToVisit: 'November – February',
    image: MEDIA.spiritualAarti,
    hasDedicatedPhoto: true,
    overview:
      'Positioned at the meeting point of the Ganga, Yamuna, and mythical Saraswati, Prayagraj blends deep pilgrimage traditions with grand colonial-era boulevards, historic residences, and sprawling riverfronts.',
    significance:
      'Host city to the periodic Kumbh and annual Magh Mela gatherings, celebrated for sacred river bathing and literary heritage.',
    attractions: [
      { name: 'Triveni Sangam', description: 'Iconic river confluence reachable via traditional rowboats from the sandy banks.' },
      { name: 'Bade Hanuman Ji Temple', description: 'Revered shrine adjacent to the Sangam featuring a unique reclining deity.' },
      { name: 'Anand Bhawan', description: 'Historic mansion and museum illustrating chapters of India’s modern freedom movement.' },
      { name: 'Chandrashekhar Azad Park', description: 'Lush heritage park offering quiet tree-lined walkways in the heart of the city.' },
    ],
    travelTips: [
      'Easily explored as a comfortable same-day round trip from Varanasi.',
      'Wear modest, quick-dry footwear if planning a boat ride and sacred dip at Sangam.',
      'Winter festival weekends carry route diversions—confirm departure timing early.',
    ],
    relatedPackageSlugs: ['prayagraj-triveni-sangam-day-tour', 'varanasi-prayagraj-ayodhya-triangle'],
  },
  {
    id: 'dest-sarnath',
    slug: 'sarnath',
    name: 'Sarnath',
    region: 'Varanasi Suburb, UP',
    tagline: 'Tranquil deer park where the Buddha delivered his first sermon.',
    distanceFromVaranasi: 'Approx. 12 km (35 – 45 mins)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.heroVaranasi,
    hasDedicatedPhoto: false,
    overview:
      'Just northeast of bustling Varanasi lies Sarnath—a remarkably peaceful sanctuary of landscaped gardens, ancient brick stupas, monastic temples, and classical Mauryan sculptures.',
    significance:
      'One of the four principal pilgrimage sites of Buddhism, marking the turning of the Wheel of Dharma.',
    attractions: [
      { name: 'Dhamek Stupa', description: 'Towering cylindrical brick and stone monument dating to the Gupta period.' },
      { name: 'Sarnath Archaeological Museum', description: 'Home to the original polished sandstone Lion Capital emblem of India (closed Fridays).' },
      { name: 'Mulagandha Kuti Vihar', description: 'Modern temple adorned with murals illustrating the life of the Buddha.' },
      { name: 'Chaukhandi Stupa', description: 'Ancient terraced monument marking the spot of reunion with the first five disciples.' },
    ],
    travelTips: [
      'Plan your visit on any day other than Friday if you wish to tour the Archaeological Museum.',
      'Pairs effortlessly with a sunrise boat ride in Varanasi during the same day.',
    ],
    relatedPackageSlugs: ['kashi-darshan-2n-3d', 'sarnath-bodh-gaya-buddhist-trail'],
  },
  {
    id: 'dest-bodh-gaya',
    slug: 'bodh-gaya',
    name: 'Bodh Gaya',
    region: 'Bihar',
    tagline: 'World sanctuary of enlightenment beneath the sacred Bodhi Tree.',
    distanceFromVaranasi: 'Approx. 255 km (5.5 – 6 hrs)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.spiritualAarti,
    hasDedicatedPhoto: false,
    overview:
      'A UNESCO World Heritage pilgrimage town radiating extraordinary calm, Bodh Gaya brings together monastic communities from Japan, Thailand, Tibet, Bhutan, Sri Lanka, and beyond around the majestic Mahabodhi Temple.',
    significance:
      'The exact site where Siddhartha Gautama attained enlightenment over 2,500 years ago.',
    attractions: [
      { name: 'Mahabodhi Temple Complex', description: 'Towering pyramid-spired shrine overlooking the sacred Bodhi Tree and meditation gardens.' },
      { name: 'Great Buddha Statue', description: '80-foot sandstone sculpture seated serenely along a tree-lined avenue.' },
      { name: 'International Monasteries', description: 'Distinctive Thai, Japanese, Tibetan, and Bhutanese architectural sanctuaries.' },
      { name: 'Sujata Garh', description: 'Historic mound across the Falgu River linked to the Buddha’s enlightenment journey.' },
    ],
    travelTips: [
      'Mobile phones are restricted inside the inner Mahabodhi complex; leave devices safely in your vehicle.',
      'Ideal as a 2-night extension from Varanasi alongside Sarnath.',
    ],
    relatedPackageSlugs: ['sarnath-bodh-gaya-buddhist-trail'],
  },
  {
    id: 'dest-lucknow',
    slug: 'lucknow',
    name: 'Lucknow',
    region: 'Central Uttar Pradesh',
    tagline: 'Graceful Nawabi domes, manicured gardens, and refined Awadhi craft.',
    distanceFromVaranasi: 'Approx. 310 km (5.5 – 6 hrs)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.tajAgra,
    hasDedicatedPhoto: false,
    overview:
      'The capital of Uttar Pradesh charms visitors with elaborate vaulted monuments, serene riverfront parks, Chikankari embroidery workshops, and celebrated Awadhi culinary hospitality.',
    significance:
      'A historic centre of North Indian architecture, Urdu poetry, classical kathak, and courtly refinement.',
    attractions: [
      { name: 'Bara Imambara & Bhool Bhulaiya', description: 'Monumental 18th-century vaulted hall famed for its intricate upper labyrinth.' },
      { name: 'Rumi Darwaza', description: 'Iconic ornate gateway framing the ceremonial heart of old Lucknow.' },
      { name: 'Chota Imambara', description: 'Gilded chandelier-lit monument surrounded by reflecting water channels.' },
      { name: 'The Residency', description: 'Quiet landscaped historical ruins preserving 19th-century archives.' },
    ],
    travelTips: [
      'Connects seamlessly to Agra via the smooth Agra–Lucknow Expressway.',
      'Allocate an unhurried afternoon to browse heritage Chikankari textile boutiques.',
    ],
    relatedPackageSlugs: ['up-heritage-lucknow-agra', 'custom-north-india-holiday'],
  },
  {
    id: 'dest-agra',
    slug: 'agra',
    name: 'Agra',
    region: 'Western Uttar Pradesh',
    tagline: 'Poetic marble symmetry along the curving banks of the Yamuna.',
    distanceFromVaranasi: 'Approx. 610 km (Expressway / Multi-City)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.tajAgra,
    hasDedicatedPhoto: true,
    overview:
      'Agra preserves the pinnacle of Mughal artistic craftsmanship—highlighted by the luminous Taj Mahal, imposing red sandstone fortresses, and tranquil Persian-style gardens.',
    significance:
      'Home to three UNESCO World Heritage monuments representing India’s grand architectural legacy.',
    attractions: [
      { name: 'Taj Mahal', description: 'Iconic white marble mausoleum inlaid with semi-precious stones, best admired at dawn.' },
      { name: 'Agra Fort', description: 'Palatial red sandstone citadel featuring marble pavilions with views across the Yamuna.' },
      { name: 'Mehtab Bagh', description: 'Riverside charbagh garden offering unobstructed sunset reflections of the Taj Mahal.' },
      { name: 'Itimad-ud-Daulah', description: 'Delicate marble garden tomb celebrated for its intricate latticework.' },
    ],
    travelTips: [
      'Remember that the Taj Mahal remains closed to visitors every Friday.',
      'Pre-book sunrise entry times to enjoy calm gardens and crisp morning light.',
    ],
    relatedPackageSlugs: ['up-heritage-lucknow-agra', 'agra-mathura-vrindavan-circuit'],
  },
  {
    id: 'dest-mathura',
    slug: 'mathura',
    name: 'Mathura',
    region: 'Braj Region, Uttar Pradesh',
    tagline: 'Historic river ghats and living devotional traditions of Braj.',
    distanceFromVaranasi: 'Approx. 665 km (Multi-City Circuit)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.ayodhyaTemple,
    hasDedicatedPhoto: false,
    overview:
      'Steeped in poetry and devotion along the Yamuna River, Mathura blends sacred pilgrimage temples with centuries-old sandstone ghats, traditional sweets, and vibrant seasonal festivities.',
    significance:
      'Revered as the birthplace of Lord Krishna and the spiritual gateway to the Braj Bhoomi circuit.',
    attractions: [
      { name: 'Shri Krishna Janmabhoomi', description: 'Principal devotional shrine complex drawing pilgrims from across the globe.' },
      { name: 'Vishram Ghat', description: 'Traditional riverfront steps illuminated every evening by floating oil lamps.' },
      { name: 'Dwarkadhish Temple', description: 'Ornate shrine famed for vivid ceiling paintings and ceremonial swing festivals.' },
      { name: 'Government Museum Mathura', description: 'Renowned gallery showcasing rare Kushana and Gupta sandstone sculpture.' },
    ],
    travelTips: [
      'Combine Mathura with neighbouring Vrindavan and Agra in a cohesive 3–4 day trip.',
      'Respect local temple photography guidelines inside inner sanctums.',
    ],
    relatedPackageSlugs: ['agra-mathura-vrindavan-circuit'],
  },
  {
    id: 'dest-vrindavan',
    slug: 'vrindavan',
    name: 'Vrindavan',
    region: 'Braj Region, Uttar Pradesh',
    tagline: 'Carved sandstone temples, sacred groves, and evening kirtan.',
    distanceFromVaranasi: 'Approx. 675 km (Multi-City Circuit)',
    bestTimeToVisit: 'October – March',
    image: MEDIA.ayodhyaTemple,
    hasDedicatedPhoto: false,
    overview:
      'Minutes north of Mathura lies Vrindavan—a vibrant town filled with intricately sculpted temples, quiet courtyards, and melodic evening chants echoing across heritage lanes.',
    significance:
      'Celebrated in classical music and devotional literature as the cherished childhood sanctuary of Lord Krishna.',
    attractions: [
      { name: 'Banke Bihari Temple', description: 'Iconic shrine renowned for brief, deeply moving darshan glimpses.' },
      { name: 'Prem Mandir', description: 'Luminous Italian-marble temple illuminated dramatically after dusk.' },
      { name: 'ISKCON Sri Krishna Balaram Mandir', description: 'Peaceful marble courtyard echoing with continuous devotional chanting.' },
      { name: 'Kesi Ghat', description: 'Quiet riverside structure framed by sandstone arches along the Yamuna.' },
    ],
    travelTips: [
      'Check seasonal morning and evening temple opening timings before scheduling your day.',
      'Arrive early at Banke Bihari Temple on weekends to navigate crowds comfortably.',
    ],
    relatedPackageSlugs: ['agra-mathura-vrindavan-circuit'],
  },
  {
    id: 'dest-chitrakoot',
    slug: 'chitrakoot',
    name: 'Chitrakoot',
    region: 'Bundelkhand Border, UP–MP',
    tagline: 'Forested hills, quiet riverbanks, and sacred cave sanctuaries.',
    distanceFromVaranasi: 'Approx. 250 km (5.5 – 6 hrs)',
    bestTimeToVisit: 'September – March',
    image: MEDIA.heroVaranasi,
    hasDedicatedPhoto: false,
    overview:
      'Tucked among gentle forested ridges along the Mandakini River, Chitrakoot offers a refreshingly unhurried spiritual escape steeped in Ramayana legends, morning mist, and tranquil riverside steps.',
    significance:
      'Revered as a serene forest retreat associated with Lord Rama, Sita, and Lakshmana.',
    attractions: [
      { name: 'Ram Ghat', description: 'Peaceful river steps lined with colourful boats and gentle twilight aarti.' },
      { name: 'Kamadgiri Hill', description: 'Sacred forested hill encircled by a shaded devotional parikrama path.' },
      { name: 'Gupt Godavari Caves', description: 'Fascinating limestone caves with natural flowing water streams.' },
      { name: 'Hanumandhara', description: 'Elevated hilltop shrine accessible via steps or ropeway offering wide valley vistas.' },
    ],
    travelTips: [
      'Ideal for travellers seeking natural quietude away from dense urban pilgrimage crowds.',
      'Best combined with a Prayagraj stopover when driving from Varanasi.',
    ],
    relatedPackageSlugs: ['chitrakoot-prayagraj-heritage'],
  },
];
