'use strict';
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const config = require('../config');

const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const img = (n) => `/img/scenes/${n}.svg`;
const days = (...items) => items.map(([title, details, accommodation = '', meals = ''], i) => ({ day: i + 1, title, details, accommodation, meals }));
const FB = 'Breakfast, lunch & dinner';

const tours = [
  {
    slug: 'bwindi-gorilla-trekking-3-days', group_size: '1-7 people', style: 'Midrange', transport: 'Private 4x4 Land Cruiser', badge: 'Best seller', title: '3-Day Bwindi Gorilla Trekking Safari', country: 'Uganda',
    destination: 'Bwindi Impenetrable National Park', category: 'Primates', duration_days: 3, price_usd: 1450,
    summary: 'Come face to face with a habituated mountain gorilla family in the misty forests of Bwindi.',
    description: 'Bwindi Impenetrable Forest shelters almost half of the world\'s mountain gorillas. This short, focused safari takes you from Kampala to the forest, through a full day of guided trekking with Uganda Wildlife Authority rangers, and back, with comfortable lodges and a private 4x4 the whole way.',
    highlights: ['One hour with a habituated gorilla family', 'Expert UWA ranger guides', 'Batwa community visit (optional)', 'Scenic drive through the Kigezi highlands'],
    itinerary: days(
      ['Kampala to Bwindi', 'Early pick-up and drive south-west via the Equator crossing at Kayabwe, with lunch in Mbarara. Arrive in the evening at your lodge on the forest edge.'],
      ['Gorilla trekking', 'Briefing at the park office, then trek into the forest with rangers and trackers. Treks take 2 to 6 hours. Spend one magical hour with the gorillas, then relax or join a community walk.'],
      ['Bwindi to Kampala', 'Breakfast, then drive back to Kampala, arriving in the evening.'],
    ),
    includes: ['Gorilla trekking permit (USD 800)', 'Private 4x4 safari vehicle and driver-guide', 'Full-board accommodation', 'Bottled water on drives', 'Park entrance fees'],
    excludes: ['International flights and visa', 'Tips and personal items', 'Travel insurance', 'Alcoholic drinks'],
    cover_image: img('gorilla'), gallery: [img('gorilla'), img('mountains')], featured: true,
  },
  {
    slug: 'murchison-falls-safari-4-days', group_size: '2-7 people', style: 'Midrange', transport: 'Private 4x4 Land Cruiser', badge: 'Best value', title: '4-Day Murchison Falls Wildlife Safari', country: 'Uganda',
    destination: 'Murchison Falls National Park', category: 'Wildlife', duration_days: 4, price_usd: 890,
    summary: 'Game drives, a Nile launch cruise to the foot of the falls and rhino tracking at Ziwa.',
    description: 'Uganda\'s largest national park, where the Nile forces itself through a 7-metre gorge. Track white rhinos at Ziwa Sanctuary on the way, enjoy morning and evening game drives on the northern bank, and cruise to the bottom of the thundering falls.',
    highlights: ['Rhino tracking on foot at Ziwa', 'Launch cruise to the bottom of the falls', 'Hike to the top of Murchison Falls', 'Elephants, giraffes, lions and buffalo'],
    itinerary: days(
      ['Kampala to Murchison via Ziwa', 'Drive north, stopping at Ziwa Rhino Sanctuary for rhino tracking on foot. Continue to the park for dinner.'],
      ['Game drive and Nile cruise', 'Early ferry crossing and morning game drive in the Buligi area. Afternoon launch cruise upstream to the falls, with hippos, crocodiles and birds.'],
      ['Top of the falls', 'Optional morning drive, then a guided hike to the top of the falls for the classic view. Evening at leisure.'],
      ['Return to Kampala', 'Breakfast and drive back to Kampala via Masindi.'],
    ),
    includes: ['Private 4x4 vehicle and guide', 'Accommodation and meals', 'Park fees and launch cruise', 'Rhino tracking fees'],
    excludes: ['Flights and visa', 'Tips', 'Drinks', 'Travel insurance'],
    cover_image: img('falls'), gallery: [img('falls'), img('savanna')], featured: true,
  },
  {
    slug: 'queen-elizabeth-safari-3-days', group_size: '2-7 people', style: 'Budget', transport: 'Private 4x4 safari van', badge: '', title: '3-Day Queen Elizabeth & Tree-Climbing Lions', country: 'Uganda',
    destination: 'Queen Elizabeth National Park', category: 'Wildlife', duration_days: 3, price_usd: 780,
    summary: 'Kazinga Channel boat cruise, crater lakes and the famous tree-climbing lions of Ishasha.',
    description: 'Queen Elizabeth is Uganda\'s most varied savanna park, home to more than 600 bird species. Cruise the Kazinga Channel among hundreds of hippos and elephants, drive the Kasenyi plains, and search for lions resting in fig trees in Ishasha.',
    highlights: ['Kazinga Channel boat cruise', 'Ishasha tree-climbing lions', 'Explosion crater lakes drive', 'Over 600 bird species'],
    itinerary: days(
      ['Kampala to Queen Elizabeth', 'Drive west through Fort Portal or Mbarara with views of the Rwenzori. Arrive for dinner.'],
      ['Game drive and boat cruise', 'Morning game drive on the Kasenyi plains. Afternoon boat cruise on the Kazinga Channel.'],
      ['Ishasha and return', 'Search for tree-climbing lions in Ishasha, then drive back to Kampala or continue to Bwindi.'],
    ),
    includes: ['Private 4x4 vehicle and guide', 'Accommodation and meals', 'Park fees and boat cruise'],
    excludes: ['Flights and visa', 'Tips', 'Drinks', 'Travel insurance'],
    cover_image: img('savanna'), gallery: [img('savanna'), img('crater')], featured: true,
  },
  {
    slug: 'jinja-source-of-the-nile-2-days', group_size: '1-12 people', style: 'Budget', transport: 'Private minivan', badge: '', title: '2-Day Jinja Source of the Nile Adventure', country: 'Uganda',
    destination: 'Jinja', category: 'Adventure', duration_days: 2, price_usd: 390,
    summary: 'White-water rafting, a boat ride to the source of the Nile and quad biking in Jinja.',
    description: 'Jinja is East Africa\'s adventure capital. Stand where the Nile begins its journey to the Mediterranean, raft grade 3 to 5 rapids, and finish with sunset on the river.',
    highlights: ['Boat ride to the source of the Nile', 'Full-day white-water rafting', 'Quad biking or kayaking', 'Sunset cruise'],
    itinerary: days(
      ['Kampala to Jinja', 'Drive east via Mabira Forest. Boat to the source of the Nile, then quad biking and a sunset cruise.'],
      ['Rafting and return', 'A full day of rafting on the Nile with lunch on the river, then return to Kampala.'],
    ),
    includes: ['Transport and guide', 'Accommodation and meals', 'Rafting and boat activities'],
    excludes: ['Tips', 'Drinks', 'Optional extra activities'],
    cover_image: img('nile'), gallery: [img('nile'), img('lake')], featured: false,
  },
  {
    slug: 'uganda-primates-wildlife-7-days', group_size: '2-7 people', style: 'Luxury', transport: 'Private 4x4 Land Cruiser', badge: 'Editor choice', title: '7-Day Uganda Primates & Wildlife Classic', country: 'Uganda',
    destination: 'Kibale, Queen Elizabeth & Bwindi', category: 'Primates', duration_days: 7, price_usd: 2950,
    summary: 'Chimpanzees in Kibale, big game in Queen Elizabeth and gorillas in Bwindi in one week.',
    description: 'Our most complete Uganda safari. Track chimpanzees in Kibale Forest, walk the Bigodi wetland, cruise the Kazinga Channel, search for Ishasha\'s lions and finish with mountain gorillas in Bwindi, then unwind at Lake Bunyonyi.',
    highlights: ['Chimpanzee tracking in Kibale', 'Gorilla trekking in Bwindi', 'Kazinga Channel cruise', 'Relaxing day at Lake Bunyonyi'],
    itinerary: days(
      ['Kampala to Kibale', 'Drive to Fort Portal and the crater lakes region.'],
      ['Chimpanzee tracking', 'Morning chimp tracking in Kibale and an afternoon Bigodi wetland walk.'],
      ['To Queen Elizabeth', 'Drive south with a game drive en route and an afternoon Kazinga Channel cruise.'],
      ['Ishasha to Bwindi', 'Search for tree-climbing lions in Ishasha, continue to Bwindi.'],
      ['Gorilla trekking', 'A full day with rangers to find a gorilla family.'],
      ['Lake Bunyonyi', 'Canoe among the islands of Lake Bunyonyi.'],
      ['Return to Kampala', 'Drive back to Kampala.'],
    ),
    includes: ['Gorilla and chimpanzee permits', 'Private 4x4 vehicle and guide', 'All accommodation and meals', 'Park fees and activities'],
    excludes: ['Flights and visa', 'Tips', 'Drinks', 'Travel insurance'],
    cover_image: img('mountains'), gallery: [img('mountains'), img('gorilla'), img('lake')], featured: true,
  },
  {
    slug: 'masai-mara-lake-nakuru-5-days', group_size: '2-6 people', style: 'Midrange', transport: '4x4 Land Cruiser with pop-up roof', badge: '', title: '5-Day Masai Mara & Lake Nakuru', country: 'Kenya',
    destination: 'Masai Mara & Lake Nakuru', category: 'Wildlife', duration_days: 5, price_usd: 1650,
    summary: 'Big Five game drives in the Mara and flamingos and rhinos at Lake Nakuru.',
    description: 'Kenya\'s most famous savanna, where the great migration crosses from July to October. Combine three days in the Mara with Lake Nakuru\'s rhinos and the Great Rift Valley viewpoints.',
    highlights: ['Big Five game drives', 'Great migration season (Jul to Oct)', 'Lake Nakuru rhinos', 'Optional hot-air balloon'],
    itinerary: days(
      ['Nairobi to Masai Mara', 'Drive via the Great Rift Valley viewpoint to the Mara.'],
      ['Full day in the Mara', 'Full-day game drive with a picnic lunch by the Mara River.'],
      ['Mara and Maasai village', 'Morning game drive and an optional Maasai village visit.'],
      ['To Lake Nakuru', 'Drive to Lake Nakuru for an afternoon game drive.'],
      ['Return to Nairobi', 'Morning drive, then return to Nairobi.'],
    ),
    includes: ['Pop-up roof safari vehicle and guide', 'Accommodation and meals', 'Park fees'],
    excludes: ['Flights and visa', 'Balloon safari', 'Tips', 'Drinks'],
    cover_image: img('crater'), gallery: [img('crater'), img('savanna')], featured: true,
  },
  {
    slug: 'serengeti-ngorongoro-6-days', group_size: '2-6 people', style: 'Luxury', transport: '4x4 Land Cruiser with pop-up roof', badge: 'Deal of the day', title: '6-Day Serengeti & Ngorongoro Crater', country: 'Tanzania',
    destination: 'Serengeti, Ngorongoro & Tarangire', category: 'Wildlife', duration_days: 6, price_usd: 2400,
    summary: 'Tarangire\'s elephants, endless Serengeti plains and a day inside the Ngorongoro Crater.',
    description: 'Tanzania\'s northern circuit: elephants and baobabs in Tarangire, two full days on the Serengeti plains and a descent into the Ngorongoro Crater, one of the best places in Africa to see black rhino.',
    highlights: ['Two days in the Serengeti', 'Ngorongoro Crater floor game drive', 'Tarangire elephants and baobabs', 'Great migration (seasonal)'],
    itinerary: days(
      ['Arusha to Tarangire', 'Afternoon game drive among elephants and baobabs.'],
      ['To the Serengeti', 'Drive via the Ngorongoro highlands to the central Serengeti.'],
      ['Serengeti', 'A full day of game drives.'],
      ['Serengeti', 'Morning game drive, then on to the crater rim.'],
      ['Ngorongoro Crater', 'Descend into the crater for a half-day game drive.'],
      ['Return to Arusha', 'Drive back to Arusha.'],
    ),
    includes: ['4x4 Land Cruiser and guide', 'Accommodation and meals', 'Park and crater fees'],
    excludes: ['Flights and visa', 'Tips', 'Drinks', 'Travel insurance'],
    cover_image: img('lake'), gallery: [img('lake'), img('savanna')], featured: true,
  },
  {
    slug: 'kampala-city-cultural-tour-1-day', group_size: '1-10 people', style: 'Family', transport: 'Private car with driver', badge: '', title: '1-Day Kampala City & Cultural Tour', country: 'Uganda',
    destination: 'Kampala', category: 'Culture', duration_days: 1, price_usd: 85,
    summary: 'Kasubi Tombs, Namugongo Martyrs Shrine, Owino market and the best rolex in town.',
    description: 'Discover the history and buzz of Uganda\'s capital with a local guide: royal Buganda sites, places of worship, markets and a taste of Ugandan street food.',
    highlights: ['Kasubi Royal Tombs', 'Namugongo Martyrs Shrine', 'Bahai Temple and Gaddafi Mosque', 'Street food tasting'],
    itinerary: days(['City tour', 'Hotel pick-up, guided visits across the city, lunch at a local restaurant and drop-off in the evening.']),
    includes: ['Transport and guide', 'Entrance fees', 'Lunch'],
    excludes: ['Tips', 'Personal shopping'],
    cover_image: img('city'), gallery: [img('city')], featured: false,
  },
];

// Tours added in version 2 (also added to existing databases once, by slug).
const moreTours = [
  {
    slug: 'rwanda-gorilla-trekking-3-days', title: '3-Day Rwanda Gorilla Trekking Safari', country: 'Rwanda',
    destination: 'Volcanoes National Park', category: 'Primates', duration_days: 3, price_usd: 2150,
    group_size: '1-7 people', style: 'Luxury', transport: 'Private 4x4 Land Cruiser', badge: '',
    summary: 'Fly into Kigali and trek mountain gorillas on the slopes of the Virunga volcanoes.',
    description: 'A short, comfortable gorilla safari that starts and ends in Kigali. Visit the Kigali Genocide Memorial, drive to Musanze in the shadow of the Virunga volcanoes, and spend a magical hour with a gorilla family in Volcanoes National Park.',
    highlights: ['Gorilla trekking in Volcanoes National Park', 'Kigali city tour and memorial visit', 'Views of the Virunga volcanoes', 'Optional golden monkey trek'],
    itinerary: days(
      ['Kigali to Musanze', 'Airport pick-up, Kigali city tour and memorial visit, then a scenic drive to Musanze.', 'Mid-range lodge in Musanze', 'Lunch & dinner'],
      ['Gorilla trekking', 'Early briefing at Kinigi park headquarters, then trek to your assigned gorilla family. Afternoon free or village visit.', 'Mid-range lodge in Musanze', FB],
      ['Return to Kigali', 'Optional golden monkey trek, then return to Kigali for your flight.', '', 'Breakfast & lunch'],
    ),
    includes: ['Rwanda gorilla permit (USD 1,500)', 'Private 4x4 vehicle and driver-guide', 'Accommodation and meals as listed', 'Airport transfers'],
    excludes: ['International flights and visa', 'Golden monkey permit', 'Tips and drinks', 'Travel insurance'],
    cover_image: img('mountains'), gallery: [img('mountains'), img('gorilla')], featured: false,
  },
  {
    slug: 'akagera-big-five-3-days', title: '3-Day Akagera Big Five Safari', country: 'Rwanda',
    destination: 'Akagera National Park', category: 'Wildlife', duration_days: 3, price_usd: 980,
    group_size: '2-7 people', style: 'Midrange', transport: 'Private 4x4 Land Cruiser', badge: '',
    summary: "Rwanda's savanna park: lions, rhinos, elephants and a boat trip on Lake Ihema.",
    description: 'Akagera is a conservation success story and the only place in Rwanda to see the Big Five. Combine morning and afternoon game drives with a boat safari on Lake Ihema among hippos and crocodiles.',
    highlights: ['Big Five game drives', 'Boat safari on Lake Ihema', 'Easy drive from Kigali', 'Great birdlife'],
    itinerary: days(
      ['Kigali to Akagera', 'Drive east to Akagera with an afternoon game drive.', 'Lodge in Akagera', 'Lunch & dinner'],
      ['Full day in Akagera', 'Morning game drive in the northern plains and an afternoon boat safari on Lake Ihema.', 'Lodge in Akagera', FB],
      ['Return to Kigali', 'Morning game drive on the way out, then drive back to Kigali.', '', 'Breakfast & lunch'],
    ),
    includes: ['Private 4x4 vehicle and guide', 'Park fees and boat safari', 'Accommodation and meals as listed'],
    excludes: ['Flights and visa', 'Tips and drinks', 'Travel insurance'],
    cover_image: img('savanna'), gallery: [img('savanna'), img('lake')], featured: false,
  },
  {
    slug: 'zanzibar-beach-holiday-4-days', title: '4-Day Zanzibar Beach & Stone Town Escape', country: 'Zanzibar',
    destination: 'Stone Town & Nungwi', category: 'Beach', duration_days: 4, price_usd: 890,
    group_size: '1-10 people', style: 'Honeymoon', transport: 'Private transfers', badge: '',
    summary: 'The perfect end to a safari: white sand, spice farms and the alleys of Stone Town.',
    description: 'Relax after your safari on the Spice Island. Explore historic Stone Town, visit a spice farm, and unwind on the beaches of the north coast with an optional sunset dhow cruise.',
    highlights: ['Stone Town walking tour', 'Spice farm visit', 'White-sand beaches of Nungwi', 'Sunset dhow cruise (optional)'],
    itinerary: days(
      ['Arrive in Zanzibar', 'Airport pick-up and transfer to Stone Town. Evening at Forodhani food market.', 'Boutique hotel in Stone Town', 'Dinner'],
      ['Stone Town & spice tour', 'Guided walk through Stone Town, then a spice farm tour. Transfer to the beach.', 'Beach resort in Nungwi', 'Breakfast & dinner'],
      ['Beach day', 'Free day to swim, snorkel or relax.', 'Beach resort in Nungwi', 'Breakfast & dinner'],
      ['Departure', 'Transfer to the airport for your flight.', '', 'Breakfast'],
    ),
    includes: ['Airport and hotel transfers', 'Accommodation and meals as listed', 'Stone Town and spice tours'],
    excludes: ['Flights', 'Zanzibar tourist levy', 'Optional activities', 'Drinks and tips'],
    cover_image: img('lake'), gallery: [img('lake'), img('city')], featured: false,
  },
  {
    slug: 'mabamba-shoebill-day-trip', title: '1-Day Mabamba Swamp Shoebill Excursion', country: 'Uganda',
    destination: 'Mabamba Swamp, Entebbe', category: 'Birding', duration_days: 1, price_usd: 140,
    group_size: '1-6 people', style: 'Birding', transport: 'Private car and canoe', badge: 'Best value',
    summary: 'Paddle through papyrus channels in search of the prehistoric-looking shoebill stork.',
    description: 'Mabamba Swamp on the shores of Lake Victoria is one of the best places in the world to see the rare shoebill. Ideal on your first or last day in Uganda, close to Entebbe airport.',
    highlights: ['Search for the shoebill stork', 'Traditional canoe ride', 'Over 300 bird species recorded', 'Close to Entebbe airport'],
    itinerary: days(['Shoebill excursion', 'Early pick-up in Entebbe or Kampala, drive to Mabamba, canoe through the swamp with a local birding guide, and return after lunch.', '', 'Lunch']),
    includes: ['Transport and guide', 'Canoe and local guide fees', 'Lunch and water'],
    excludes: ['Tips', 'Personal items'],
    cover_image: img('lake'), gallery: [img('lake')], featured: false,
  },
  {
    slug: 'lake-mburo-wildlife-2-days', title: '2-Day Lake Mburo Wildlife Safari', country: 'Uganda',
    destination: 'Lake Mburo National Park', category: 'Wildlife', duration_days: 2, price_usd: 420,
    group_size: '2-7 people', style: 'Family', transport: 'Private 4x4 safari van', badge: '',
    summary: 'Zebras, impalas and a boat cruise, the closest savanna park to Kampala.',
    description: 'A great short safari for families and weekend breaks. Lake Mburo is home to zebras, elands, impalas and hippos, and allows walking and horseback safaris.',
    highlights: ['Game drive among zebras and impalas', 'Boat cruise on Lake Mburo', 'Guided nature walk', 'Equator stop'],
    itinerary: days(
      ['Kampala to Lake Mburo', 'Drive west via the Equator, afternoon game drive and boat cruise.', 'Tented camp in Lake Mburo', 'Lunch & dinner'],
      ['Nature walk and return', 'Guided morning walk, then drive back to Kampala.', '', 'Breakfast & lunch'],
    ),
    includes: ['Transport and guide', 'Park fees and boat cruise', 'Accommodation and meals as listed'],
    excludes: ['Drinks', 'Tips', 'Horseback safari'],
    cover_image: img('savanna'), gallery: [img('savanna'), img('lake')], featured: false,
  },
  {
    slug: 'rwenzori-mountains-trek-7-days', title: '7-Day Rwenzori Mountains Trek', country: 'Uganda',
    destination: 'Rwenzori Mountains National Park', category: 'Adventure', duration_days: 7, price_usd: 1950,
    group_size: '2-8 people', style: 'Midrange', transport: 'Private 4x4 and guided trek', badge: '',
    summary: 'Hike through giant heathers and lobelias in the legendary Mountains of the Moon.',
    description: 'A challenging trek for fit hikers through the unique alpine vegetation of the Rwenzori Mountains, staying in mountain huts with experienced porters and guides.',
    highlights: ['Afro-alpine giant plants', 'Glacier views', 'Experienced mountain guides and porters', 'Mountain hut accommodation'],
    itinerary: days(
      ['Kampala to Kasese', 'Drive west to the foothills of the Rwenzori.', 'Hotel in Kasese', 'Lunch & dinner'],
      ['Start of the trek', 'Register at the trailhead and hike through montane forest.', 'Mountain hut', FB],
      ['Into the heather zone', 'Climb through bamboo and giant heather.', 'Mountain hut', FB],
      ['Alpine zone', 'Hike among giant lobelias with glacier views.', 'Mountain hut', FB],
      ['High camp', 'Acclimatisation hike and views of the peaks.', 'Mountain hut', FB],
      ['Descent', 'Descend to the trailhead.', 'Hotel in Kasese', FB],
      ['Return to Kampala', 'Drive back to Kampala.', '', 'Breakfast & lunch'],
    ),
    includes: ['Park and trekking fees', 'Guides, porters and huts', 'Meals on the mountain', 'Transport from Kampala'],
    excludes: ['Climbing gear rental', 'Tips for guides and porters', 'Travel insurance'],
    cover_image: img('mountains'), gallery: [img('mountains')], featured: false,
  },
  {
    slug: 'discover-burundi-3-days', title: '3-Day Discover Burundi', country: 'Burundi',
    destination: 'Bujumbura & Lake Tanganyika', category: 'Culture', duration_days: 3, price_usd: 760,
    group_size: '2-8 people', style: 'Budget', transport: 'Private 4x4 vehicle', badge: '',
    summary: 'Lake Tanganyika beaches, the royal drummers of Gishora and the source of the Nile.',
    description: 'An off-the-beaten-track trip to the heart of Africa: Lake Tanganyika, traditional drumming, tea plantations and one of the southernmost sources of the Nile.',
    highlights: ['Lake Tanganyika beaches', 'Traditional royal drummers', 'Source of the Nile monument', 'Bujumbura city tour'],
    itinerary: days(
      ['Arrive in Bujumbura', 'Airport pick-up, city tour and sunset on Lake Tanganyika.', 'Hotel in Bujumbura', 'Dinner'],
      ['Drummers and countryside', 'Visit the Gishora drum sanctuary and tea plantations.', 'Hotel in Gitega', FB],
      ['Source of the Nile and departure', 'Visit the southern source of the Nile, then return to Bujumbura.', '', 'Breakfast & lunch'],
    ),
    includes: ['Private vehicle and guide', 'Accommodation and meals as listed', 'Entrance fees'],
    excludes: ['Flights and visa', 'Drinks and tips'],
    cover_image: img('nile'), gallery: [img('nile'), img('city')], featured: false,
  },
];

const posts = [
  {
    slug: 'when-is-the-best-time-to-track-gorillas', title: 'When is the best time to track gorillas in Uganda?',
    category: 'Travel Tips', excerpt: 'Gorilla trekking runs all year, but the dry months make the hike easier. Here is how to choose.',
    content: 'Mountain gorillas live in Bwindi and Mgahinga all year round, so you can trek in any month. What changes is the weather, and with it how muddy the trails are.\n\nThe two dry seasons, June to September and December to February, are the most popular. Trails are firmer, photos are brighter and permits sell out early, so book three to six months ahead.\n\nThe wetter months of March to May and October to November are greener and quieter, and many lodges offer lower rates. Bring good waterproof boots, gaiters and a light rain jacket.\n\nWhenever you travel, our team secures your permit as soon as you book and plans the rest of your safari around your trekking date.',
    cover_image: img('gorilla'), images: [img('gorilla'), img('mountains')],
  },
  {
    slug: 'what-to-pack-for-an-east-african-safari', title: 'What to pack for an East African safari',
    category: 'Travel Tips', excerpt: 'Neutral colours, layers, a good pair of boots and binoculars: our packing list for first-timers.',
    content: 'Packing light makes moving between lodges easier, and small charter flights often limit bags to 15 kg in soft luggage.\n\nClothing: neutral colours such as khaki, olive and beige; long sleeves for sun and mosquitoes; a warm fleece for early game drives; a wide-brimmed hat.\n\nGear: binoculars, a camera with a zoom lens, spare batteries, a power bank and a reusable water bottle.\n\nHealth: your yellow fever certificate, malaria tablets, sunscreen and insect repellent.\n\nDocuments: passport valid for six months, your East African or Uganda e-visa, and travel insurance details.',
    cover_image: img('savanna'), images: [img('savanna')],
  },
  {
    slug: 'a-morning-at-murchison-falls', title: 'A morning at Murchison Falls',
    category: 'Safari Diaries', excerpt: 'From the first ferry across the Nile to the roar of the falls: a day on safari with our guides.',
    content: 'We left the lodge before sunrise to catch the first ferry across the Nile. By 7am the Buligi plains were full of Uganda kob, Rothschild giraffes and a lone elephant crossing the track.\n\nAfter lunch we joined the launch cruise upstream. Hippos surfaced around the boat, and a huge Nile crocodile slid off the bank as we passed.\n\nThe cruise ends where the river explodes through the gorge. Standing at the top of the falls later that evening, feeling the spray, is something every guest remembers.',
    cover_image: img('falls'), images: [img('falls'), img('nile')],
  },
];

async function seed(db) {
  if ((await db.count('tours')) === 0) {
    for (const t of tours) await db.insert('tours', { id: id(), ...t, active: true, created_at: now(), updated_at: now() });
  }

  // Version 2: add the new tours and fill the new tour fields, once per database.
  const ver = await db.get('settings', 'seed_version');
  if (!ver || Number(ver.value?.v) < 2) {
    for (const t of tours) {
      const existing = await db.findOne('tours', { slug: t.slug });
      if (existing && !existing.style) await db.update('tours', existing.id, { group_size: t.group_size, style: t.style, transport: t.transport, badge: existing.badge ?? t.badge });
    }
    for (const t of moreTours) {
      if (!(await db.findOne('tours', { slug: t.slug }))) await db.insert('tours', { id: id(), ...t, active: true, created_at: now(), updated_at: now() });
    }
    const row = { id: 'seed_version', value: { v: 2 }, updated_at: now() };
    if (ver) await db.update('settings', 'seed_version', row); else await db.insert('settings', row);
  }
  if ((await db.count('posts')) === 0) {
    let offset = 0;
    for (const p of posts) {
      const at = new Date(Date.now() - (offset += 2) * 86400000).toISOString();
      await db.insert('posts', { id: id(), ...p, author: 'Freeport Safaris Team', published: true, published_at: at, created_at: at, updated_at: at });
    }
  }

  // Version 3: real photos, day-by-day activities, pick-up/drop-off details, new tours and the
  // home page video. Only touches content the team has not changed themselves.
  const ver3 = await db.get('settings', 'seed_version');
  if (Number(ver3?.value?.v) < 3) {
    await upgradeToV3(db);
    await db.update('settings', 'seed_version', { value: { v: 3 }, updated_at: now() });
  }
  const nowIso = now();
  if ((await db.count('admins')) === 0) {
    const hash = await bcrypt.hash(config.auth.adminPassword, 10);
    const admins = [
      { email: 'brianlezen@gmail.com', name: 'Gebukoba Brian', title: 'Chief Executive Officer', phone: '+256 784 857562', sort_order: 1,
        bio: 'Leads Freeport Safaris with a passion for showing visitors the best of East Africa, safely and responsibly.' },
      { email: 'ssegawajesse@gmail.com', name: 'Ssegawa Jesse', title: 'Manager', phone: '+256 741 141433', sort_order: 2,
        bio: 'Plans itineraries, handles bookings and makes sure every guest is looked after from arrival to departure.' },
    ];
    for (const a of admins) {
      await db.insert('admins', { id: id(), ...a, role: 'admin', status: 'approved', show_on_site: true, photo: '', company: 'Freeport Safaris East African Ltd', password_hash: hash, created_at: nowIso, updated_at: nowIso });
    }
    if (!process.env.ADMIN_PASSWORD) console.warn('[db] Admin accounts created with the development password. Set ADMIN_PASSWORD in .env.');
  }

  // Upgrade accounts created by the first version (role used to hold the job title).
  for (const a of await db.all('admins')) {
    if (['admin', 'operator'].includes(a.role) && a.status) continue;
    await db.update('admins', a.id, {
      role: 'admin',
      status: 'approved',
      title: a.title || (a.role === 'CEO' ? 'Chief Executive Officer' : a.role || ''),
      show_on_site: a.show_on_site ?? true,
      sort_order: a.sort_order ?? 10,
      updated_at: nowIso,
    });
  }
}

const isScene = (u) => typeof u === 'string' && u.startsWith('/img/scenes/');

async function upgradeToV3(db) {
  const content = require('./tour-content');
  for (const [slug, e] of Object.entries(content.enrich)) {
    const t = await db.findOne('tours', { slug });
    if (!t) continue;
    const patch = {};
    if (e.cover_image && isScene(t.cover_image)) patch.cover_image = e.cover_image;
    if (e.gallery && (t.gallery || []).every(isScene)) patch.gallery = e.gallery;
    if (e.arrival_info && !t.arrival_info) patch.arrival_info = e.arrival_info;
    if (e.departure_info && !t.departure_info) patch.departure_info = e.departure_info;
    // Merge day details only if the itinerary is still the original one (same day titles, no activities yet).
    const days = t.itinerary || [];
    if (e.itinerary && days.length === e.itinerary.length && days.every((d, i) => d.title === e.itinerary[i].title && !(d.activities || []).length)) {
      patch.itinerary = days.map((d, i) => {
        const extra = Object.fromEntries(Object.entries(e.itinerary[i]).filter(([, val]) => val !== '' && val !== undefined));
        return { ...d, ...extra, day: i + 1 };
      });
    }
    if (Object.keys(patch).length) await db.update('tours', t.id, { ...patch, updated_at: now() });
  }
  for (const t of content.newTours) {
    if (await db.findOne('tours', { slug: t.slug })) continue;
    const itinerary = t.itinerary.map((d, i) => ({ day: i + 1, details: '', accommodation: '', meals: '', activities: [], image: '', destination: '', ...d }));
    await db.insert('tours', { id: id(), ...t, itinerary, active: true, created_at: now(), updated_at: now() });
  }
  for (const [slug, e] of Object.entries(content.postCovers)) {
    const p = await db.findOne('posts', { slug });
    if (p && isScene(p.cover_image)) await db.update('posts', p.id, { cover_image: e.cover_image, images: (p.images || []).every(isScene) ? e.images : p.images });
  }
  for (const p of content.newPosts) {
    if (await db.findOne('posts', { slug: p.slug })) continue;
    const at = now();
    await db.insert('posts', { id: id(), ...p, author: 'Freeport Safaris Team', published: true, published_at: at, created_at: at, updated_at: at });
  }
  // Saved website settings that still use the old drawings fall back to the new photo defaults.
  const site = await db.get('settings', 'site');
  if (site?.value) {
    const v = { ...site.value };
    for (const [k, val] of Object.entries(v)) if (isScene(val)) delete v[k];
    if (Array.isArray(v.hero_images) && v.hero_images.every(isScene)) delete v.hero_images;
    await db.update('settings', 'site', { value: v, updated_at: now() });
    require('../services/settings').clearCache?.();
  }
}

module.exports = { seed, tours, moreTours, posts };
