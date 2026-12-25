export const GO_PAY = 200,
  FINE = 50,
  PRISON = 10,
  HOUSES = 32,
  HOTELS = 12;
export const RULES = {
  double: {
    icon: 'x2',
    name: 'Double rent for a full set',
    text: 'Own a whole country and visitors pay you double.',
    on: true,
  },
  vacation: {
    icon: 'palm',
    name: 'Vacation cash',
    text: 'Taxes and fines pile up. Land on Vacation to take it all.',
    on: true,
  },
  auction: {
    icon: 'gavel',
    name: 'Auction',
    text: 'If someone doesn’t buy a city, everyone can bid on it.',
    on: true,
  },
  prison: {
    icon: 'bars',
    name: 'No rent while in prison',
    text: 'Nobody pays you while you are in prison.',
    on: false,
  },
  mortgage: {
    icon: 'bank',
    name: 'Mortgage',
    text: 'Borrow half a city’s price. No rent until you repay.',
    on: true,
  },
  even: {
    icon: 'homes',
    name: 'Build evenly',
    text: 'One house in each city before any gets a second.',
    on: true,
  },
  order: { icon: 'dice', name: 'Roll to see who starts', text: 'The highest roll goes first.', on: true },
};
export const CASH_OPTIONS = [500, 1000, 1500, 2000, 2500, 3000];
export const DISTRICTS = {
  brazil: { name: 'Brazil', color: '#1f9d6b', build: 50 },
  israel: { name: 'Israel', color: '#3f9fd8', build: 50 },
  italy: { name: 'Italy', color: '#d9578f', build: 100 },
  germany: { name: 'Germany', color: '#e08a1e', build: 100 },
  china: { name: 'China', color: '#d8392f', build: 150 },
  france: { name: 'France', color: '#7a5fd0', build: 150 },
  uk: { name: 'United Kingdom', color: '#12807a', build: 200 },
  usa: { name: 'United States', color: '#2f56b8', build: 200 },
};
// `rent` is the land alone, then one to four houses, then a hotel
const s = (name, district, price, ...rent) => ({ kind: 'city', name, district, price, rent });
const air = name => ({ kind: 'airport', name, price: 200 }),
  co = (name, icon) => ({ kind: 'company', name, icon, price: 150 });
const sur = () => ({ kind: 'surprise', name: 'Surprise' }),
  tre = () => ({ kind: 'treasure', name: 'Treasure' });
export const SPACES = [
  { kind: 'start', name: 'Start' },
  s('Salvador', 'brazil', 60, 2, 10, 30, 90, 160, 250),
  tre(),
  s('Rio', 'brazil', 60, 4, 20, 60, 180, 320, 450),
  { kind: 'tax', name: 'Earnings Tax', flat: 200 },
  air('TLV Airport'),
  s('Haifa', 'israel', 100, 6, 30, 90, 270, 400, 550),
  sur(),
  s('Tel Aviv', 'israel', 100, 6, 30, 90, 270, 400, 550),
  s('Jerusalem', 'israel', 120, 8, 40, 100, 300, 450, 600),
  { kind: 'prison', name: 'Prison' },
  s('Venice', 'italy', 140, 10, 50, 150, 450, 625, 750),
  co('Power Company', 'bolt'),
  s('Milan', 'italy', 140, 10, 50, 150, 450, 625, 750),
  s('Rome', 'italy', 160, 12, 60, 180, 500, 700, 900),
  air('FCO Airport'),
  s('Frankfurt', 'germany', 180, 14, 70, 200, 550, 750, 950),
  tre(),
  s('Munich', 'germany', 180, 14, 70, 200, 550, 750, 950),
  s('Berlin', 'germany', 200, 16, 80, 220, 600, 800, 1000),
  { kind: 'vacation', name: 'Vacation' },
  s('Shenzhen', 'china', 220, 18, 90, 250, 700, 875, 1050),
  sur(),
  s('Beijing', 'china', 220, 18, 90, 250, 700, 875, 1050),
  s('Shanghai', 'china', 240, 20, 100, 300, 750, 925, 1100),
  air('CDG Airport'),
  s('Lyon', 'france', 260, 22, 110, 330, 800, 975, 1150),
  s('Toulouse', 'france', 260, 22, 110, 330, 800, 975, 1150),
  co('Water Company', 'drop'),
  s('Paris', 'france', 280, 24, 120, 360, 850, 1025, 1200),
  { kind: 'goprison', name: 'Go to Prison' },
  s('Liverpool', 'uk', 300, 26, 130, 390, 900, 1100, 1275),
  s('Manchester', 'uk', 300, 26, 130, 390, 900, 1100, 1275),
  tre(),
  s('London', 'uk', 320, 28, 150, 450, 1000, 1200, 1400),
  air('JFK Airport'),
  sur(),
  s('San Francisco', 'usa', 350, 35, 175, 500, 1100, 1300, 1500),
  { kind: 'tax', name: 'Premium Tax', flat: 100 },
  s('New York', 'usa', 400, 50, 200, 600, 1400, 1700, 2000),
].map((x, i) => ({ ...x, i }));
export const N = SPACES.length,
  SIDE = N / 4;
export const LEVELS = ['Land only', '1 house', '2 houses', '3 houses', '4 houses', 'Hotel'];
export const AIRPORT_RENT = [0, 25, 50, 100, 200];
// What a card can do: cash (fixed), house/hotel (per building), each (every rival pays you, or you pay every
// rival), to (travel to a space), near (the next space of a kind, at a higher rent), step, jail, pass.
// A card's place in its deck is also the number of its picture.
export const CARDS = {
  surprise: [
    { text: 'You sold your window seat. Twice.', cash: 50 },
    { text: 'You raced a camel and got a speeding ticket.', cash: -15 },
    { text: 'A tailwind carries you all the way to Start.', to: 0 },
    { text: 'You wake up on the red-eye to New York.', to: 39 },
    { text: 'A stranger’s boarding pass takes you to CDG Airport.', to: 25 },
    { text: 'You left your hat three stops ago.', step: -3 },
    { text: 'That was not your suitcase. Go to prison.', jail: true },
    { text: 'A guard loves your ukulele. Leave prison once for free.', pass: true },
    { text: 'Pigeons moved in. Pay $25 per house and $100 per hotel.', house: -25, hotel: -100 },
    { text: 'Last call! Run to the next airport. If it is owned, pay double rent.', near: 'airport' },
    {
      text: 'A street parade drops you at the next airport. If it is owned, pay double rent.',
      near: 'airport',
    },
    { text: 'Wrong ferry, right city. You dock in Venice.', to: 11 },
    { text: 'You dozed off in a hammock and woke up in Shanghai.', to: 24 },
    { text: 'Your holiday slideshow ran four hours. Pay every rival $50 for sitting through it.', each: -50 },
    { text: 'Your one-star review of the moon went viral.', cash: 150 },
    {
      text: 'The taxi takes the scenic route to the next company. If it is owned, throw again and pay 10 times the dice.',
      near: 'company',
    },
  ],
  treasure: [
    { text: 'Your street food photo comes second in a contest.', cash: 10 },
    { text: 'A stranger mails back your lost wallet, with extra in it.', cash: 100 },
    { text: 'Someone paid you to stop singing.', cash: 25 },
    { text: 'You find a gold coin in a dumpling.', cash: 200 },
    { text: 'Your suitcase took a different holiday.', cash: -50 },
    { text: 'You tipped in the wrong currency.', cash: -100 },
    { text: 'You organise the group photo. Every rival chips in $10.', each: 10 },
    { text: 'The warden is your cousin. Leave prison once for free.', pass: true },
    {
      text: 'Your balconies are in bloom. The gardener wants $40 per house and $115 per hotel.',
      house: -40,
      hotel: -115,
    },
    { text: 'The loyalty card finally pays off.', cash: 20 },
    { text: 'None of these keys are yours. Go to prison.', jail: true },
    { text: 'A café names a sandwich after you.', cash: 50 },
    { text: 'Your fridge magnets are now a business.', cash: 100 },
    { text: 'You walked off with the museum audio guide.', cash: -50 },
    { text: 'You lead a lost tour group home to Start.', to: 0 },
    { text: 'You found a lost cat. Its owner is very grateful.', cash: 100 },
  ],
};
// The travellers. Each has four coats, and everybody can wear anything.
export const TOKENS = [
  'fox',
  'panda',
  'cat',
  'frog',
  'bunny',
  'penguin',
  'shiba',
  'axolotl',
  'tiger',
  'koala',
  'elephant',
  'yeti',
];
export const TOKEN_NAMES = {
  fox: 'Fox',
  panda: 'Panda',
  cat: 'Cat',
  frog: 'Frog',
  bunny: 'Bunny',
  penguin: 'Penguin',
  shiba: 'Shiba',
  axolotl: 'Axolotl',
  tiger: 'Tiger',
  koala: 'Koala',
  elephant: 'Elephant',
  yeti: 'Yeti',
};
// What a traveller can change, in the order it is stored: one number for each line
export const WEAR = [
  { key: 'coat', name: 'Coat', of: ['Classic', 'Second', 'Third', 'Fourth'] },
  { key: 'eyes', name: 'Eyes', of: ['Bright', 'Happy', 'Sleepy', 'Surprised', 'Wink'] },
  {
    key: 'outfit',
    name: 'Outfit',
    of: [
      'Nothing',
      'Hoodie',
      'Beach shirt',
      'Explorer',
      'Suit',
      'Raincoat',
      'Puffer jacket',
      'Dungarees',
      'Spacesuit',
      'Tracksuit',
    ],
  },
  {
    key: 'hat',
    name: 'Hat',
    of: [
      'Nothing',
      'Cap',
      'Beanie',
      'Straw hat',
      'Top hat',
      'Crown',
      'Party hat',
      'Chef hat',
      'Headphones',
      'Cowboy hat',
      'Propeller cap',
      'Flower crown',
    ],
  },
  {
    key: 'glasses',
    name: 'Glasses',
    of: ['Nothing', 'Round', 'Shades', 'Stars', 'Hearts', 'Ski goggles', 'Snorkel'],
  },
  {
    key: 'gear',
    name: 'Gear',
    of: ['Nothing', 'Backpack', 'Camera', 'Scarf', 'Cape', 'Guitar', 'Swim ring', 'Jetpack', 'Balloon'],
  },
];
// How each one looks before anybody dresses them
export const STARTER = {
  fox: [0, 0, 3, 0, 0, 1],
  panda: [0, 0, 1, 8, 0, 0],
  cat: [0, 0, 4, 4, 0, 0],
  frog: [0, 1, 5, 0, 0, 0],
  bunny: [0, 0, 7, 0, 0, 3],
  penguin: [0, 0, 0, 2, 0, 3],
  shiba: [0, 1, 2, 3, 0, 2],
  axolotl: [0, 0, 8, 0, 0, 7],
  tiger: [0, 0, 9, 1, 2, 0],
  koala: [0, 2, 6, 0, 1, 0],
  elephant: [0, 0, 2, 9, 0, 5],
  yeti: [0, 0, 0, 10, 5, 8],
};
export const wearOk = w =>
  Array.isArray(w) &&
  w.length === WEAR.length &&
  w.every((v, i) => Number.isInteger(v) && v >= 0 && v < WEAR[i].of.length);
export const PCOLORS = [
  '#f0503c',
  '#1ea7e0',
  '#f5b014',
  '#8a5cf0',
  '#1fb27a',
  '#f268a6',
  '#ff8a2b',
  '#14b5b0',
  '#8fbf2a',
  '#2f5bea',
];

// A country's name inside a sentence: all of Brazil, but all of the United States
export const country = d => (DISTRICTS[d].name.startsWith('United') ? 'the ' : '') + DISTRICTS[d].name;
