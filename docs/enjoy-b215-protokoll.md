# Enjoy B215 / RF215 i Kupékampen

Referens för underhåll av den publika Kupékampen-versionen med Enjoy B215-stöd, publicerad 2026-12-09. Exempel använder buzzer-ID **9** och förutsätter att mottagaren initieras med högsta ID **9**.

## Identifiering och transport

| Egenskap | Värde |
| --- | --- |
| Buzzer | Enjoy B215, kallad RF215 i SDK:t |
| USB-enhet i piloten | `HID Audience Response System`, VID:PID `10C4:1819` |
| HID-samling | Usage page `0xFF00`, usage `0x01` |
| USB till serial | Silicon Labs CP2110, partnummer `0x0A` enligt funktionsrapport `0x46` |
| RF215 på UART | 115 200 bit/s, 8 databitar, ingen paritet, 1 stoppbit, ingen flödeskontroll |
| Buzzer-ID:n i Kupékampen | 1–15. Mottagaren konfigureras med ett högsta ID inom det intervallet. Svarens ID avkodas från en fyrabitarsdel. |

EnjoyTech listar REC-A och REC-C som mottagaralternativ. USB-ID:t identifierar den seriella bryggan. RF215-stödet kontrollerar att mottagaren svarar på RF215-initieringen innan den markeras som klar.

HID-rapport-ID `0x01–0x3F` anger antalet giltiga UART-byte i rapporten. WebHID exponerar rapport-ID separat från datan. Piloten skickar 63 byte med nollutfyllnad efter nyttolasten och läser högst det antal byte som rapport-ID:t anger. Ett RF215-paket kan ligga i flera HID-rapporter, och en rapport kan innehålla flera paket.

| Funktionsrapport | Roll | Nyttolast |
| --- | --- | --- |
| `0x46` | Läs chipversion | Partnummer och version. Partnummer för CP2110 är `0A`. |
| `0x41` | Läs eller ändra UART-status | `01` aktiverar, `00` avaktiverar. Kupékampen läser tillbaka statusen efter ändring. |
| `0x43` | Rensa UART-buffertar vid initiering | `03` rensar både sänd- och mottagningsbufferten. |
| `0x50` | Läs eller ställ in UART | `00 01 C2 00 00 00 03 00` är 115 200 bit/s som 32-bitars big-endian, paritet, flödeskontroll, databitkod och stoppbitkod. |

Kupékampen läser och sparar UART-statusen och inställningarna före initiering, skriver inställningar vid behov, rensar buffertarna och aktiverar länken. Vid normal frånkoppling återställs de inställningar som ändrades. Vid misslyckad initiering görs samma återställning om USB-enheten finns kvar.

## Kommandon från Kupékampen

RF215 använder tre byte per kommando. Sista byten är XOR av de första två. Alla exempel nedan visar UART-nyttolasten i hex. Skicka varje paket som HID-utrapport `0x03` med nollutfyllnad enligt ovan. Drivrutinen väntar 10 ms efter varje skrivning.

| Åtgärd | Första två byte | Exempel | Bekräftelse eller följd |
| --- | --- | --- | --- |
| Initiera till högsta ID | `01`, `80 OR maxId` | `01 89 88` | Väntar upp till 750 ms på ett trebytepaket som börjar med `7E`. Skickar sedan stopp för att stänga en tidigare runda. |
| Parkoppla ett ID | `02`, `80 OR id` | `02 89 8B` | Väntar upp till 15 s på bekräftelse för samma ID. På B215 Classic, håll ner den stora knappen och tryck på B. |
| Öppna en ny buzzerrunda | `03 83` | `03 83 80` | Den stora knappen ger svarstur under en öppen reseledtråd. |
| Fortsätt buzzerrundan | `03 86` | `03 86 85` | Mottagaren återupptar samma runda efter låst svar medan ledtråden fortfarande är öppen. |
| Öppna för A–D | `03 8A` | `03 8A 89` | Tar emot bokstavssvar från lagen under en öppen flervalsfråga. |
| Stoppa rundan | `03 85` | `03 85 86` | Skickas när svarsfönstret stängs eller kontrollrummet byter moment. |
| Stäng av buzzrarna | `03 82` | `03 82 81` | **Koppla från HID** skickar stopp, sedan avstängning, återställer UART och stänger USB. |

## Svar från mottagaren

Byte `a` och `b` är de första två nyttolastbyten. För vanliga paket ska `a < 0x80` och den tredje byten vara `a XOR b`. Avkodaren fortsätter en byte i taget vid felaktig kontrollsumma och sparar ofullständiga paket till nästa HID-rapport. Initieringssvaret kontrolleras separat genom startbyten `7E`.

| Pakettyp | Fält | Exempel för ID 9 |
| --- | --- | --- |
| Knapptryck, typ 0 (`a >> 5 = 0`) | `b & 0x0F` ger ID. `a & 0x1F` är 1 för stor knapp och 2–5 för A–D. | Stor knapp `01 09 08`, A `02 09 0B`, B `03 09 0A`, C `04 09 0D`, D `05 09 0C`. |
| Knapptryck, typ 1 (`a >> 5 = 1`) | `b & 0x0F` ger ID. `(b >> 4) & 7` är 0–3 för A–D, 6–7 för stor knapp. | B `20 19 39`. |
| Parkoppling, typ 2 (`a >> 5 = 2` och `b >> 4 = 0`) | `((a & 0x1F) << 4) OR (b & 0x0F)` ger det bekräftade ID:t. | `40 09 49`. |

Exempelpaketen är härledda från protokollet och kan användas som testdata. En fysisk logg från mottagaren behövs för att jämföra paket från olika firmwareversioner.

## Kontrollrummet

1. Öppna [Kupékampens kontrollrum](https://destination-game-night-kupekampen.musicpartner-5031.chatgpt.site/?view=host&pack=kupekampen) i Edge eller Chrome på datorn där mottagaren sitter. Stäng Enjoy-programmet. Välj mottagaren under **Fysiska buzzers → Sök och anslut HID**.
2. Välj **Initiera mottagaren** under **Enjoy B215**. Efter mottagarbyte väljer du **Parkoppla ID** med buzzerns befintliga ID och utför knappkombinationen. Vänta på bekräftelsen.
3. Välj lag, klicka på **Tilldela ID till lag** och sedan **Aktivera buzzers**. Tilldelningen styr vilket lag som får ett inkommande knapptryck och sparas i den aktuella webbläsaren.
4. Välj **Starta tågresan** och tryck på den stora knappen när **Tid kvar** börjar räkna ner. **Släpp buzzern** öppnar en ny buzzerrunda under ledtråden. Efter **Starta frågorna** används A–D på motsvarande sätt.
5. Välj **Växla till testläge** för att stoppa svar i spelet eller **Koppla från HID** för att också skicka avstängningskommandot.

| Symtom | Kontroll |
| --- | --- |
| HID är öppet men RF215-initieringen får inget svar | Kör **Läs UART-status** för att verifiera CP2110-svaret och läs feltexten från initieringen. |
| Mottagaren svarar men buzzern väntar efter mottagarbyte | Kör **Parkoppla ID** och kontrollera att programmet visar bekräftelse för samma ID. |
| Buzzern lyser rött | Rött betyder stopp. Grönt markerar att svarsfönstret öppnat och vitt markerar buzz. Kontrollera **Tid kvar** och att **Aktiva i spelet** visas. |
| Ingen signal att tolka | **Lyssna i 15 sekunder** testar UART-länken före RF215-initieringen. **Kopiera mottagarinfo** exporterar HID-deskriptorn och eventuella inkommande prov. |

## Implementation och verifiering

- I koden för den publicerade piloten hanterar `buzzer-receiver.js` CP2110-rapporter, RF215-paket och mottagarens livscykel. `buzzers.js` kopplar fysiska ID:n till lag och `index.html` synkroniserar mottagaren med spelets svarstider.
- `npm test` på pilotens kod kör bland annat `test/buzzer-receiver.test.js`. Det simulerade RF215-testet täcker initiering, parkoppling av ID 9, delade HID-rapporter, återupptagen buzzerrunda, bokstavssvar och avstängningsordning. Fullständiga fysiska mätresultat behöver dokumenteras vid ett hårdvarutest.

## Källor

- Enjoy RF215-kommandon och svarsformat i GitHub-spegeln av [librf21x-v399, RF215](https://github.com/davehealy/librf21x-v399/blob/94ce39e561b15491a25f66bec8f9259707e538a5/src/archive/src/rf21x/rf215.cpp) och [SDK:ts HID-transport](https://github.com/davehealy/librf21x-v399/blob/94ce39e561b15491a25f66bec8f9259707e538a5/src/archive/src/gsp/gsp-hid.cpp).
- Silicon Labs om [CP2110/4:s USB-rapporter, AN434](https://www.silabs.com/documents/public/application-notes/an434-cp2110-4-interface-specification.pdf) och [UART-inställningarna, AN433](https://www.silabs.com/documents/public/application-notes/an433-cp2110-4-hid-to-uart-api-specification.pdf).
- EnjoyTech om [B215 och mottagaralternativen](https://www.enjoyvote.com/en-us/products.php?view=28) samt [integrationspaketet](https://www.enjoyvote.com/en-us/products.php?view=60).
- iZiMiX beskriver parkoppling efter mottagarbyte och knappkombinationen för B215 Classic i [Buzzer Manager, s. 25](https://bongcommunication.com/wp-content/uploads/2023/12/iZiMiX-Blind-Test-Machine-rtfm-v617.pdf#page=25).
