export const ROUND = {
  date: '29 november 2026',
  number: 30,
  source: 'https://sverigesfotboll.se/allsvenskan/matcher/',
  table: 'https://sverigesfotboll.se/allsvenskan/poangstallning/',
  format: [
    ['Degerfors IF', 'Örgryte IS', 0, 2],
    ['Djurgårdens IF', 'BK Häcken', 1, 0],
    ['IF Elfsborg', 'GAIS', 1, 1],
    ['IFK Göteborg', 'IK Sirius', 0, 1],
    ['Halmstads BK', 'Mjällby AIF', 2, 1],
    ['Kalmar FF', 'AIK', 5, 0],
    ['Malmö FF', 'IF Brommapojkarna', 1, 1],
    ['Västerås SK', 'Hammarby IF', 1, 0],
  ],
};

export const FIXTURES = [
  {
    id: 'sirius', home: 'IFK Göteborg', away: 'IK Sirius', short: ['GBG','IKS'],
    arena: 'Gamla Ullevi', city: 'Göteborg', caption: 'Guldet på spel',
    description: 'Sirius behöver hitta ett avgörande mot ett Göteborg som har haft mer boll. Bygg anfallet och ta dig in i straffområdet.',
    report: 'Zalán Vancsa nickade in avgörandet i 87:e minuten efter ett avslut i ribban. Sirius slutade etta med 64 poäng.',
    goals: ['87′ Zalán Vancsa'], score: [0,1], possession: [65,35], shots: [7,7], xg: [0.57,2.10], controlled: 1,
    minute: 84, start: [0,0], duration: 96, kits: ['#e1e9fa','#153eaf'], shorts: ['#11417d','#102024'], stripes: ['#1b59c0','#11191c'],
    source: 'https://www.fotmob.com/en-GB/matches/sirius-vs-ifk-goteborg/29wvbb',
    reportSource: 'https://ifkgoteborg.se/nyheter/a-lag/2026/47902/',
  },
  {
    id: 'djurgarden', home: 'Djurgårdens IF', away: 'BK Häcken', short: ['DIF','BKH'],
    arena: '3Arena', city: 'Stockholm', caption: 'Kampen om tredjeplatsen',
    description: 'Gå in i andra halvlek med Djurgården. Utnyttja ytan bakom Häckens mittfält och försvara en eventuell ledning.',
    report: 'Matias Siltanen gjorde matchens enda mål i 50:e minuten, framspelad av Kristian Lien.',
    goals: ['50′ Matias Siltanen'], score: [1,0], possession: [45,55], shots: [12,15], xg: [1.25,1.04], controlled: 0,
    minute: 46, start: [0,0], duration: 108, kits: ['#8bc2e8','#eac540'], shorts: ['#102447','#191d21'], stripes: ['#203d66','#201e23'],
    source: 'https://www.fotmob.com/matches/hacken-vs-djurgarden/2qxxg7',
  },
  {
    id: 'kalmar', home: 'Kalmar FF', away: 'AIK', short: ['KFF','AIK'],
    arena: 'Guldfågeln Arena', city: 'Kalmar', caption: 'Uppvisningen i Kalmar',
    description: 'Kalmar går in i andra halvlek med 2–0. Håll nollan och försök utöka genom snabba kombinationer.',
    report: 'Carl Gustafsson, Vilmer Tyrén (två mål), Kasper Paananen och Abdussalam Magashy gjorde målen.',
    goals: ['24′ Carl Gustafsson','32′ Vilmer Tyrén','53′ Kasper Paananen','65′ Vilmer Tyrén','90+2′ Abdussalam Magashy'],
    score: [5,0], possession: [43,57], shots: [20,7], xg: [3.05,0.45], controlled: 0,
    minute: 46, start: [2,0], duration: 108, kits: ['#d6353f','#e9d43f'], shorts: ['#e7e4dc','#17191d'], stripes: [null,null],
    source: 'https://www.fotmob.com/sv/matches/aik-vs-kalmar-ff/2r28at',
  },
];

export const TACTICS = [
  {id:'wide',name:'Bredd',withBall:'4–3–3',withoutBall:'4–4–2',hint:'Yttrarna håller kanten och skapar passningsvägar.'},
  {id:'press',name:'Hög press',withBall:'4–2–3–1',withoutBall:'4–2–4',hint:'Laget kliver upp. Yta öppnas bakom backlinjen.'},
  {id:'compact',name:'Lågt block',withBall:'4–2–3–1',withoutBall:'4–4–2',hint:'Försvaret faller hem och laget söker omställningar.'},
];
