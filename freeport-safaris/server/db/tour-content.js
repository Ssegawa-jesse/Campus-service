'use strict';
// Version 3 tour content: real photos, pick-up/drop-off details and a full day-by-day plan
// (main destination, photo, activities) for every seeded tour, plus new tours.
// Applied once to each database by seed.js, and only to tours the team has not edited.

const ph = (n) => `/img/photos/${n}.jpg`;
const FB = 'Breakfast, lunch & dinner';
// day(title, { destination, image, activities, details, accommodation, meals })
const day = (title, extra) => ({ title, ...extra });

const KLA_ARRIVAL = 'Pick-up from your hotel in Kampala or Entebbe, or from Entebbe International Airport. A night in Kampala or Entebbe before the safari can be arranged at extra cost.';
const KLA_END = 'Drop-off at your hotel in Kampala or at Entebbe International Airport. Please book flights after 7 pm on the last day, or ask us to arrange an extra night.';

const enrich = {
  'bwindi-gorilla-trekking-3-days': {
    cover_image: ph('mountain-gorilla'),
    gallery: [ph('mountain-gorilla'), ph('gorilla-trekking-hikers'), ph('misty-forest-sunrise'), ph('equator-uganda'), ph('safari-vans-road')],
    arrival_info: KLA_ARRIVAL,
    departure_info: KLA_END,
    itinerary: [
      day('Kampala to Bwindi', {
        destination: 'Bwindi Impenetrable National Park', image: ph('equator-uganda'),
        details: 'Your driver-guide picks you up after breakfast and you head south-west through some of Uganda\'s most beautiful countryside. Stop at the Equator for photos and a fun water experiment, have lunch in Mbarara, then climb through the green Kigezi highlands with their terraced hills, tea estates and banana plantations. You arrive at your lodge on the edge of the forest in the late afternoon.',
        activities: ['Hotel pick-up after breakfast', 'Photo stop at the Equator in Kayabwe', 'Lunch in Mbarara town', 'Scenic drive through the Kigezi highlands and tea estates', 'Check in, dinner and a briefing from your guide'],
        accommodation: 'Mid-range lodge on the edge of Bwindi Forest', meals: 'Lunch & dinner',
      }),
      day('Gorilla trekking', {
        destination: 'Bwindi Impenetrable National Park', image: ph('mountain-gorilla'),
        details: 'Today is the highlight of your safari. After an early breakfast, collect your packed lunch and report to the park office for a briefing by Uganda Wildlife Authority rangers. You then trek into the forest with rangers and trackers who know where the gorilla family slept the night before. The walk can take from one to six hours over steep, muddy trails. When you find the family you spend one unforgettable hour watching them feed, play and groom. In the afternoon you can relax or join an optional community walk.',
        activities: ['Early breakfast and packed lunch', '7:30 am briefing at the park office with UWA rangers', 'Trek through the forest with rangers, trackers and an optional porter', 'One hour with a habituated mountain gorilla family', 'Gorilla trekking certificate', 'Optional Batwa community or village walk in the afternoon'],
        accommodation: 'Mid-range lodge on the edge of Bwindi Forest', meals: FB,
      }),
      day('Bwindi to Kampala', {
        destination: 'Kampala / Entebbe', image: ph('safari-vans-road'),
        details: 'Enjoy a relaxed breakfast with views over the forest, then drive back to Kampala or Entebbe with a lunch stop on the way. You arrive in the evening, in time for a late flight or a night in the city.',
        activities: ['Breakfast with forest views', 'Drive back through Mbarara with a lunch stop', 'Optional craft shopping on the way', 'Drop-off in Kampala or at Entebbe Airport'],
        accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch',
      }),
    ],
  },

  'murchison-falls-safari-4-days': {
    cover_image: ph('murchison-falls-boat-cruise'),
    gallery: [ph('murchison-falls-boat-cruise'), ph('top-of-murchison-falls'), ph('top-of-murchison-falls-flag'), ph('waterfall-rainbow-aerial'), ph('open-vehicle-game-drive'), ph('elephant-forest-edge')],
    arrival_info: KLA_ARRIVAL,
    departure_info: KLA_END,
    itinerary: [
      day('Kampala to Murchison via Ziwa', {
        destination: 'Ziwa Rhino Sanctuary & Murchison Falls NP', image: ph('safari-vans-road'),
        activities: ['Hotel pick-up and drive north', 'Rhino tracking on foot at Ziwa Rhino Sanctuary', 'Lunch at Ziwa', 'Arrive at the park and check in'],
        accommodation: 'Mid-range lodge in Murchison Falls NP', meals: 'Lunch & dinner',
      }),
      day('Game drive and Nile cruise', {
        destination: 'Murchison Falls National Park', image: ph('murchison-falls-boat-cruise'),
        activities: ['Early ferry across the Nile', 'Morning game drive on the Buligi plains: giraffes, elephants, lions, kob', 'Lunch at the lodge', 'Afternoon boat cruise to the bottom of the falls: hippos, crocodiles and birds'],
        accommodation: 'Mid-range lodge in Murchison Falls NP', meals: FB,
      }),
      day('Top of the falls', {
        destination: 'Top of Murchison Falls', image: ph('top-of-murchison-falls'),
        activities: ['Optional sunrise game drive', 'Guided hike to the top of the falls', 'Feel the spray where the Nile squeezes through a 7 m gorge', 'Evening at leisure'],
        accommodation: 'Mid-range lodge in Murchison Falls NP', meals: FB,
      }),
      day('Return to Kampala', {
        destination: 'Kampala / Entebbe', image: ph('safari-van-park-gate'),
        activities: ['Breakfast', 'Drive back via Masindi with a lunch stop', 'Drop-off in Kampala or Entebbe'],
        accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch',
      }),
    ],
  },

  'queen-elizabeth-safari-3-days': {
    cover_image: ph('kazinga-channel-elephants'),
    gallery: [ph('kazinga-channel-elephants'), ph('game-drive-lions'), ph('open-vehicle-savanna'), ph('elephant-forest-edge')],
    arrival_info: KLA_ARRIVAL,
    departure_info: KLA_END,
    itinerary: [
      day('Kampala to Queen Elizabeth', {
        destination: 'Queen Elizabeth National Park', image: ph('open-vehicle-savanna'),
        activities: ['Hotel pick-up after breakfast', 'Equator photo stop', 'Lunch on the way', 'Views of the Rwenzori Mountains', 'Check in and dinner'],
        accommodation: 'Mid-range lodge near Queen Elizabeth NP', meals: 'Lunch & dinner',
      }),
      day('Game drive and boat cruise', {
        destination: 'Kasenyi plains & Kazinga Channel', image: ph('kazinga-channel-elephants'),
        activities: ['Sunrise game drive on the Kasenyi plains: lions, elephants, buffalo, kob', 'Visit the crater lakes viewpoint', 'Lunch at the lodge', 'Afternoon boat cruise on the Kazinga Channel among hippos and elephants'],
        accommodation: 'Mid-range lodge near Queen Elizabeth NP', meals: FB,
      }),
      day('Ishasha and return', {
        destination: 'Ishasha sector', image: ph('game-drive-lions'),
        activities: ['Early drive to Ishasha', 'Search for the famous tree-climbing lions', 'Lunch', 'Drive back to Kampala, or continue to Bwindi'],
        accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch',
      }),
    ],
  },

  'jinja-source-of-the-nile-2-days': {
    arrival_info: KLA_ARRIVAL,
    departure_info: 'Drop-off at your hotel in Kampala in the evening.',
    itinerary: [
      day('Kampala to Jinja', { destination: 'Jinja', activities: ['Drive east through Mabira Forest', 'Boat ride to the source of the Nile', 'Quad biking or kayaking', 'Sunset cruise on the Nile'], accommodation: 'Riverside lodge in Jinja', meals: 'Lunch & dinner' }),
      day('Rafting and return', { destination: 'River Nile, Jinja', activities: ['Safety briefing', 'Full day of white-water rafting (grade 3-5)', 'Lunch on the river', 'Return to Kampala'], accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch' }),
    ],
  },

  'uganda-primates-wildlife-7-days': {
    cover_image: ph('gorilla-trekking-hikers'),
    gallery: [ph('gorilla-trekking-hikers'), ph('mountain-gorilla'), ph('forest-hike'), ph('kazinga-channel-elephants'), ph('game-drive-lions'), ph('misty-forest-sunrise')],
    arrival_info: KLA_ARRIVAL,
    departure_info: KLA_END,
    itinerary: [
      day('Kampala to Kibale', { destination: 'Kibale Forest & Fort Portal', image: ph('forest-hike'), activities: ['Hotel pick-up', 'Drive to Fort Portal with lunch on the way', 'Explore the crater lakes area'], accommodation: 'Lodge near Kibale Forest', meals: 'Lunch & dinner' }),
      day('Chimpanzee tracking', { destination: 'Kibale Forest National Park', image: ph('gorilla-trekking-hikers'), activities: ['Morning chimpanzee tracking with UWA rangers', 'Lunch at the lodge', 'Bigodi Wetland walk: birds and monkeys'], accommodation: 'Lodge near Kibale Forest', meals: FB }),
      day('To Queen Elizabeth', { destination: 'Queen Elizabeth National Park', image: ph('kazinga-channel-elephants'), activities: ['Drive south with a game drive on the way', 'Afternoon Kazinga Channel boat cruise'], accommodation: 'Lodge in Queen Elizabeth NP', meals: FB }),
      day('Ishasha to Bwindi', { destination: 'Ishasha & Bwindi', image: ph('game-drive-lions'), activities: ['Game drive in Ishasha for tree-climbing lions', 'Continue to Bwindi'], accommodation: 'Lodge on the edge of Bwindi Forest', meals: FB }),
      day('Gorilla trekking', { destination: 'Bwindi Impenetrable National Park', image: ph('mountain-gorilla'), activities: ['Ranger briefing at the park office', 'Trek to a habituated gorilla family', 'One hour with the gorillas', 'Optional community walk'], accommodation: 'Lodge on the edge of Bwindi Forest', meals: FB }),
      day('Lake Bunyonyi', { destination: 'Lake Bunyonyi', image: ph('misty-forest-sunrise'), activities: ['Drive to Lake Bunyonyi', 'Canoe among the islands', 'Relax by the lake'], accommodation: 'Lakeside lodge on Lake Bunyonyi', meals: FB }),
      day('Return to Kampala', { destination: 'Kampala / Entebbe', image: ph('safari-vans-road'), activities: ['Breakfast', 'Drive back with a lunch stop', 'Drop-off in Kampala or Entebbe'], accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch' }),
    ],
  },

  'masai-mara-lake-nakuru-5-days': {
    gallery: ['/img/scenes/crater.svg', ph('giraffe-centre-nairobi'), '/img/scenes/savanna.svg'],
    arrival_info: 'Pick-up from your hotel in Nairobi or from Jomo Kenyatta International Airport.',
    departure_info: 'Drop-off at your hotel in Nairobi or at the airport.',
    itinerary: [
      day('Nairobi to Masai Mara', { destination: 'Masai Mara National Reserve', image: ph('giraffe-centre-nairobi'), activities: ['Pick-up in Nairobi', 'Great Rift Valley viewpoint', 'Arrive in the Mara for lunch', 'Afternoon game drive'], accommodation: 'Tented camp near the Mara', meals: 'Lunch & dinner' }),
      day('Full day in the Mara', { destination: 'Masai Mara National Reserve', activities: ['Full-day game drive', 'Picnic lunch by the Mara River', 'Migration river crossings (July to October)'], accommodation: 'Tented camp near the Mara', meals: FB }),
      day('Mara and Maasai village', { destination: 'Masai Mara National Reserve', activities: ['Morning game drive', 'Optional Maasai village visit', 'Optional hot-air balloon at sunrise (extra cost)'], accommodation: 'Tented camp near the Mara', meals: FB }),
      day('To Lake Nakuru', { destination: 'Lake Nakuru National Park', activities: ['Drive to Lake Nakuru', 'Afternoon game drive: rhinos, flamingos, Rothschild giraffes'], accommodation: 'Lodge at Lake Nakuru', meals: FB }),
      day('Return to Nairobi', { destination: 'Nairobi', activities: ['Morning game drive', 'Drive back to Nairobi'], accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch' }),
    ],
  },

  'serengeti-ngorongoro-6-days': {
    arrival_info: 'Pick-up from your hotel in Arusha or from Kilimanjaro International Airport.',
    departure_info: 'Drop-off in Arusha or at Kilimanjaro Airport.',
    itinerary: [
      day('Arusha to Tarangire', { destination: 'Tarangire National Park', activities: ['Pick-up in Arusha', 'Afternoon game drive among elephants and baobabs'], accommodation: 'Lodge near Tarangire', meals: 'Lunch & dinner' }),
      day('To the Serengeti', { destination: 'Serengeti National Park', activities: ['Drive over the Ngorongoro highlands', 'Game drive into the central Serengeti'], accommodation: 'Camp in the central Serengeti', meals: FB }),
      day('Serengeti', { destination: 'Serengeti National Park', activities: ['Full day of game drives', 'Big cats on the Seronera plains'], accommodation: 'Camp in the central Serengeti', meals: FB }),
      day('Serengeti', { destination: 'Serengeti National Park', activities: ['Morning game drive', 'Drive to the crater rim'], accommodation: 'Lodge on the Ngorongoro rim', meals: FB }),
      day('Ngorongoro Crater', { destination: 'Ngorongoro Crater', activities: ['Descend into the crater', 'Half-day game drive: black rhino, lions, flamingos'], accommodation: 'Lodge near Karatu', meals: FB }),
      day('Return to Arusha', { destination: 'Arusha', activities: ['Breakfast', 'Drive back to Arusha'], accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch' }),
    ],
  },

  'kampala-city-cultural-tour-1-day': {
    cover_image: ph('welcome-to-uganda'),
    gallery: [ph('welcome-to-uganda'), ph('equator-uganda')],
    arrival_info: 'Pick-up from your hotel in Kampala or Entebbe at about 9 am.',
    departure_info: 'Drop-off at your hotel in the evening.',
    itinerary: [
      day('City tour', { destination: 'Kampala', image: ph('welcome-to-uganda'), activities: ['Kasubi Royal Tombs', 'Namugongo Martyrs Shrine', 'Bahai Temple and the National Mosque', 'Lunch at a local restaurant', 'Owino market and a rolex tasting'], accommodation: 'No accommodation', meals: 'Lunch' }),
    ],
  },

  'rwanda-gorilla-trekking-3-days': {
    cover_image: ph('mountain-gorilla'),
    gallery: [ph('mountain-gorilla'), ph('gorilla-trekking-hikers'), ph('misty-forest-sunrise')],
    arrival_info: 'Pick-up from Kigali International Airport or your hotel in Kigali.',
    departure_info: 'Drop-off at Kigali International Airport or your hotel.',
    itinerary: [
      day('Kigali to Musanze', { destination: 'Kigali & Musanze', image: ph('misty-forest-sunrise'), activities: ['Airport or hotel pick-up', 'Kigali city tour and memorial visit', 'Drive to Musanze below the Virunga volcanoes'] }),
      day('Gorilla trekking', { destination: 'Volcanoes National Park', image: ph('mountain-gorilla'), activities: ['Briefing at Kinigi park headquarters', 'Trek to your assigned gorilla family', 'One hour with the gorillas', 'Optional village visit'] }),
      day('Return to Kigali', { destination: 'Kigali', image: ph('gorilla-trekking-hikers'), activities: ['Optional golden monkey trek', 'Drive back to Kigali', 'Airport drop-off'] }),
    ],
  },

  'akagera-big-five-3-days': {
    cover_image: ph('elephant-forest-edge'),
    gallery: [ph('elephant-forest-edge'), '/img/scenes/savanna.svg', '/img/scenes/lake.svg'],
    arrival_info: 'Pick-up from your hotel in Kigali or Kigali International Airport.',
    departure_info: 'Drop-off in Kigali.',
    itinerary: [
      day('Kigali to Akagera', { destination: 'Akagera National Park', image: ph('elephant-forest-edge'), activities: ['Drive east to Akagera', 'Afternoon game drive'] }),
      day('Full day in Akagera', { destination: 'Akagera National Park', activities: ['Morning game drive in the northern plains', 'Boat safari on Lake Ihema'] }),
      day('Return to Kigali', { destination: 'Kigali', activities: ['Game drive on the way out', 'Drive back to Kigali'] }),
    ],
  },

  'zanzibar-beach-holiday-4-days': {
    arrival_info: 'Pick-up from Abeid Amani Karume International Airport, Zanzibar.',
    departure_info: 'Drop-off at Zanzibar airport.',
    itinerary: [
      day('Arrive in Zanzibar', { destination: 'Stone Town', activities: ['Airport pick-up', 'Check in at Stone Town', 'Evening at Forodhani food market'] }),
      day('Stone Town & spice tour', { destination: 'Stone Town & spice farms', activities: ['Guided Stone Town walk', 'Spice farm tour and tasting', 'Transfer to the beach'] }),
      day('Beach day', { destination: 'Nungwi', activities: ['Swim and snorkel', 'Optional sunset dhow cruise'] }),
      day('Departure', { destination: 'Zanzibar airport', activities: ['Breakfast', 'Airport transfer'] }),
    ],
  },

  'mabamba-shoebill-day-trip': {
    arrival_info: 'Pick-up from your hotel in Entebbe or Kampala at about 6:30 am.',
    departure_info: 'Drop-off at your hotel or Entebbe Airport in the afternoon.',
    itinerary: [
      day('Shoebill excursion', { destination: 'Mabamba Swamp', activities: ['Early pick-up', 'Canoe through the papyrus channels with a local birding guide', 'Search for the shoebill and other water birds', 'Lunch and return'] }),
    ],
  },

  'lake-mburo-wildlife-2-days': {
    cover_image: ph('open-vehicle-savanna'),
    gallery: [ph('open-vehicle-savanna'), ph('equator-uganda'), '/img/scenes/lake.svg'],
    arrival_info: KLA_ARRIVAL,
    departure_info: 'Drop-off in Kampala or Entebbe in the evening.',
    itinerary: [
      day('Kampala to Lake Mburo', { destination: 'Lake Mburo National Park', image: ph('equator-uganda'), activities: ['Drive west with an Equator stop', 'Afternoon game drive: zebras, impalas, elands', 'Boat cruise on Lake Mburo'] }),
      day('Nature walk and return', { destination: 'Lake Mburo National Park', image: ph('open-vehicle-savanna'), activities: ['Guided morning nature walk', 'Optional horseback safari (extra cost)', 'Drive back to Kampala'] }),
    ],
  },

  'rwenzori-mountains-trek-7-days': {
    cover_image: ph('misty-forest-sunrise'),
    gallery: [ph('misty-forest-sunrise'), ph('mount-elgon-hike'), '/img/scenes/mountains.svg'],
    arrival_info: KLA_ARRIVAL,
    departure_info: KLA_END,
  },

  'discover-burundi-3-days': {
    arrival_info: 'Pick-up from Bujumbura International Airport.',
    departure_info: 'Drop-off at Bujumbura International Airport.',
  },
};

// New tours in version 3, built around the company's own photos.
const newTours = [
  {
    slug: 'sipi-falls-mount-elgon-3-days', title: '3-Day Sipi Falls & Mount Elgon Adventure', country: 'Uganda',
    destination: 'Sipi Falls, Kapchorwa', category: 'Adventure', duration_days: 3, price_usd: 520,
    group_size: '1-10 people', style: 'Budget', transport: 'Private 4x4 safari van', badge: 'Best value',
    summary: 'Hike behind three spectacular waterfalls on the slopes of Mount Elgon and taste local coffee.',
    description: 'Sipi Falls is a series of three waterfalls on the foothills of Mount Elgon, near the Kenyan border. This short adventure combines a guided hike to all three falls, cool mountain air, a coffee tour with local farmers and wide views over the plains of eastern Uganda.',
    highlights: ['Guided hike to all three Sipi waterfalls', 'Walk behind the main waterfall', 'Coffee tour with local farmers', 'Views of Mount Elgon and the Karamoja plains', 'Optional 100 m abseil'],
    includes: ['Private vehicle and driver-guide', 'Accommodation and meals as listed', 'Local hiking guide', 'Coffee tour'],
    excludes: ['Abseiling (optional)', 'Drinks and tips', 'Travel insurance'],
    cover_image: ph('sipi-falls-view'),
    gallery: [ph('sipi-falls-view'), ph('sipi-falls-hikers'), ph('waterfall-close-up'), ph('mount-elgon-hike')],
    arrival_info: KLA_ARRIVAL,
    departure_info: 'Drop-off in Kampala or Entebbe in the evening.',
    itinerary: [
      day('Kampala to Sipi Falls', { destination: 'Sipi Falls', image: ph('sipi-falls-view'), details: 'Drive east via Jinja and Mbale and climb into the foothills of Mount Elgon. Your first view of the main waterfall comes as you reach your lodge.', activities: ['Hotel pick-up after breakfast', 'Drive via Jinja and Mbale', 'Lunch on the way', 'Sunset views over the main waterfall'], accommodation: 'Lodge overlooking Sipi Falls', meals: 'Lunch & dinner' }),
      day('Sipi Falls hike', { destination: 'Sipi Falls & Mount Elgon foothills', image: ph('sipi-falls-hikers'), details: 'A full day on foot with a local guide. Hike down to the bottom of the main 100 m waterfall, walk behind the smaller falls through caves and farmland, and enjoy a picnic lunch with views of the plains.', activities: ['Guided hike to all three waterfalls', 'Walk behind the waterfall and visit the caves', 'Picnic lunch', 'Optional abseil beside the main falls', 'Village and farm visit'], accommodation: 'Lodge overlooking Sipi Falls', meals: FB }),
      day('Coffee tour and return', { destination: 'Sipi & Kampala', image: ph('waterfall-close-up'), details: 'Learn how Bugisu Arabica coffee is grown, picked, roasted and brewed by local farmers, then drive back to Kampala.', activities: ['Coffee tour from bean to cup', 'Drive back to Kampala with a lunch stop', 'Drop-off in Kampala or Entebbe'], accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch' }),
    ],
    featured: true,
  },
  {
    slug: 'mount-elgon-wagagai-peak-5-days', title: '5-Day Mount Elgon Wagagai Peak Trek', country: 'Uganda',
    destination: 'Mount Elgon National Park', category: 'Adventure', duration_days: 5, price_usd: 1250,
    group_size: '2-10 people', style: 'Midrange', transport: 'Private 4x4 and guided trek', badge: '',
    summary: 'Climb to Wagagai Peak (4,321 m), the highest point of Mount Elgon, through forest, heather and moorland.',
    description: 'Mount Elgon is an ancient extinct volcano on the Uganda-Kenya border with one of the largest volcanic bases in the world. This trek follows the steep Sasa trail through bamboo forest and heath to the alpine moorland, with a summit day to Wagagai Peak. No technical climbing is needed, but a good level of fitness is.',
    highlights: ['Summit Wagagai Peak at 4,321 m', 'Bamboo forest, heather and giant lobelias', 'Experienced mountain guides and porters', 'Camping under the stars', 'Views into the vast Elgon caldera'],
    includes: ['Park entry and climbing fees', 'Mountain guide, porters and ranger', 'Camping equipment and meals on the mountain', 'Transport from Kampala and back'],
    excludes: ['Personal trekking gear', 'Tips for guides and porters', 'Travel insurance'],
    cover_image: ph('wagagai-peak'),
    gallery: [ph('wagagai-peak'), ph('mount-elgon-hike'), ph('sipi-falls-hikers'), ph('waterfall-close-up')],
    arrival_info: KLA_ARRIVAL,
    departure_info: 'Drop-off in Kampala or Entebbe in the evening of day 5.',
    itinerary: [
      day('Kampala to Budadiri', { destination: 'Budadiri (Mount Elgon)', image: ph('sipi-falls-view'), activities: ['Hotel pick-up', 'Drive east via Jinja and Mbale', 'Briefing and gear check with your mountain guide'], accommodation: 'Guesthouse in Budadiri', meals: 'Lunch & dinner' }),
      day('Budadiri to Sasa River Camp', { destination: 'Sasa trail (about 2,900 m)', image: ph('mount-elgon-hike'), activities: ['Register at the park office', 'Climb through farmland and bamboo forest', 'Steep "wall of death" section', 'Arrive at Sasa River Camp'], accommodation: 'Mountain camp (tents)', meals: FB }),
      day('Sasa River Camp to Mude Cave Camp', { destination: 'Mude Cave Camp (about 3,500 m)', image: ph('mount-elgon-hike'), activities: ['Hike into the heath and moorland zone', 'Giant groundsels and lobelias', 'Acclimatisation walk'], accommodation: 'Mountain camp (tents)', meals: FB }),
      day('Summit Wagagai Peak', { destination: 'Wagagai Peak (4,321 m)', image: ph('wagagai-peak'), activities: ['Very early start', 'Summit Wagagai Peak for sunrise views', 'Look into the Elgon caldera', 'Descend to Sasa River Camp'], accommodation: 'Mountain camp (tents)', meals: FB }),
      day('Descend and return', { destination: 'Budadiri & Kampala', image: ph('sipi-falls-hikers'), activities: ['Descend to Budadiri', 'Certificate and farewell to the crew', 'Drive back to Kampala'], accommodation: 'No accommodation (end of tour)', meals: 'Breakfast & lunch' }),
    ],
    featured: false,
  },
  {
    slug: 'bwindi-fly-in-gorilla-3-days', title: '3-Day Fly-in Gorilla Safari to Bwindi', country: 'Uganda',
    destination: 'Bwindi Impenetrable National Park', category: 'Primates', duration_days: 3, price_usd: 2650,
    group_size: '1-6 people', style: 'Fly-in', transport: 'Domestic flights + 4x4 transfers', badge: 'Editor choice',
    summary: 'Skip the long drive: fly from Entebbe to the forest in about an hour and spend more time with the gorillas.',
    description: 'For travellers short on time, this safari replaces the long road trip with scheduled domestic flights between Entebbe and the airstrips near Bwindi. You land close to the forest, trek the mountain gorillas, and fly back with the same day free for onward travel.',
    highlights: ['Scenic flights over Uganda', 'Gorilla trekking in Bwindi', 'More time in the forest, less on the road', 'Comfortable lodge on the forest edge'],
    includes: ['Gorilla trekking permit (USD 800)', 'Return domestic flights Entebbe - Bwindi airstrip', 'Airstrip transfers in a 4x4 vehicle', 'Accommodation and meals as listed'],
    excludes: ['International flights and visa', 'Excess luggage (15 kg soft bag limit)', 'Tips and drinks', 'Travel insurance'],
    cover_image: ph('mountain-gorilla'),
    gallery: [ph('mountain-gorilla'), ph('gorilla-trekking-hikers'), ph('misty-forest-sunrise')],
    arrival_info: 'Transfer from your hotel in Entebbe or Kampala to Entebbe International Airport (or the Kajjansi airfield) for your morning flight.',
    departure_info: 'Afternoon flight back to Entebbe, where we meet you and drop you at your hotel or connect you to your international flight.',
    itinerary: [
      day('Fly to Bwindi', { destination: 'Bwindi Impenetrable National Park', image: ph('misty-forest-sunrise'), activities: ['Transfer to the airport for your morning flight', 'Scenic flight to the airstrip near Bwindi', 'Meet your driver-guide and transfer to the lodge', 'Afternoon nature walk or relax'], accommodation: 'Lodge on the edge of Bwindi Forest', meals: 'Lunch & dinner' }),
      day('Gorilla trekking', { destination: 'Bwindi Impenetrable National Park', image: ph('mountain-gorilla'), activities: ['Early breakfast and packed lunch', 'Briefing with UWA rangers', 'Trek to a habituated gorilla family', 'One hour with the gorillas'], accommodation: 'Lodge on the edge of Bwindi Forest', meals: FB }),
      day('Fly back to Entebbe', { destination: 'Entebbe', image: ph('gorilla-trekking-hikers'), activities: ['Relaxed breakfast', 'Transfer to the airstrip', 'Flight back to Entebbe and hotel drop-off'], accommodation: 'No accommodation (end of tour)', meals: 'Breakfast' }),
    ],
    featured: false,
  },
];

// Blog photo updates and a new post that shows photos inside the story.
const postCovers = {
  'when-is-the-best-time-to-track-gorillas': { cover_image: ph('mountain-gorilla'), images: [ph('mountain-gorilla'), ph('gorilla-trekking-hikers')] },
  'what-to-pack-for-an-east-african-safari': { cover_image: ph('safari-van-group'), images: [ph('safari-van-group')] },
  'a-morning-at-murchison-falls': { cover_image: ph('murchison-falls-boat-cruise'), images: [ph('murchison-falls-boat-cruise'), ph('top-of-murchison-falls'), ph('top-of-murchison-falls-flag')] },
};

const newPosts = [
  {
    slug: 'photo-diary-sipi-falls-and-wagagai-peak', title: 'Photo diary: Sipi Falls and Wagagai Peak',
    category: 'Safari Diaries', excerpt: 'Waterfalls, coffee farms and the summit of Mount Elgon: a week in eastern Uganda in pictures.',
    content: [
      'Eastern Uganda is often skipped by first-time visitors, but our guests who make the trip always say it was a highlight. Here is a week with one of our groups in pictures.',
      '## Day 1: First sight of Sipi',
      'After the drive from Kampala via Jinja and Mbale, the road climbs into the foothills of Mount Elgon. The main Sipi waterfall drops about 100 metres right in front of the lodge.',
      '![The main Sipi waterfall from the lodge](/img/photos/sipi-falls-view.jpg)',
      '## Day 2: Hiking to the three falls',
      'With a local guide we hiked down to the foot of the main waterfall, walked behind the smaller falls and stopped for a picnic with views of the plains. Bring shoes with good grip, as the paths can be slippery.',
      '![Our group with walking sticks at Sipi](/img/photos/sipi-falls-hikers.jpg)',
      '![Getting close to the falls](/img/photos/waterfall-close-up.jpg)',
      '## Days 3 to 6: Up Mount Elgon',
      'From Budadiri the Sasa trail climbs steeply through farmland and bamboo forest into the moorland. On summit day we started before dawn and reached **Wagagai Peak, 4,321 metres** above sea level.',
      '![On the summit of Wagagai Peak](/img/photos/wagagai-peak.jpg)',
      'Want to do the same trip? Have a look at our 3-day Sipi Falls adventure and the 5-day Wagagai Peak trek, or ask us to combine them.',
    ].join('\n\n'),
    cover_image: ph('wagagai-peak'),
    images: [ph('wagagai-peak'), ph('sipi-falls-view'), ph('sipi-falls-hikers'), ph('waterfall-close-up')],
  },
];

module.exports = { enrich, newTours, postCovers, newPosts };
