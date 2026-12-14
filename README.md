# Destination Game Night

Spelbar pilotdemo för O’Learys Karlstad med tre bildledtrådar och sju frågor, varav fyra om matcher i Champions League, SHL, Allsvenskan och NHL. Välj **Starta TV-demon** för automatisk visning eller **Spela med fyra lag** för att styra spelet från kontrollrummet.

## Straffduellen

[Öppna spelet](https://tryggspel.github.io/destination-game-night/shootout/) eller välj **Straffduellen** efter fråga 3 i TV-programmet. På mobilen ger **Träna själv** fem försök i vald sport eller sex när båda sporterna är med. Sätt fingret i målet, dra siktet och släpp när mätaren är grön. Börja på ena sidan och avsluta på den andra för att finta. På dator styr du direkt i målet.

I [TV-tävlingen](https://tryggspel.github.io/destination-game-night/shootout/?tv&sport=2) spelar två till fyra lag, eller alla fyra när tävlingen ingår i quizet. Låt TV-fliken vara öppen. Varje lag skannar QR-koden med en telefon och väljer sin plats. Nästa lag täcker en av fem zoner inom 6,5 sekunder. Annars styr datorn målvakten. Skytten har 20 sekunder. När alla skjutit växlar sporten i det blandade läget. I en enskild sport spelar varje lag tre rundor. Vid lika resultat spelar ledarna upp till tre extra rundor och kan sedan dela segern. Skotten spelas upp i slow motion. Resultattavlan visar mål och missar.

Tryck på **För över poäng till quizet** när spelet är avgjort. Varje mål i grundomgången ger fem poäng och en ensam segrare får fem bonuspoäng. Överföring kan göras en gång. Datorstyrda motståndare används i Mobilstudions sololäge. Vid nätproblem finns **Spela på samma skärm** med datorstyrd målvakt. Mobilkontrollerna använder samma krypterade anslutning och publika testrelä som Slutomgången. Testa det lokala nätet inför ett evenemang.

Spelets canvas och den fristående filmen har formatet 3840 × 2160. Mobilens skärm och TV:ns utgång bestämmer fysisk visningsupplösning. Arenabakgrunderna är illustrationer i 1672 × 941 som skalas upp, målvakterna är animerade bildserier och nät, skottbanor och grafik ritas i spelmotorn. Originalmusik och ljudeffekter är syntetiserade. [Mobilstudion i 4K](https://tryggspel.github.io/destination-game-night/?view=studio&uhd=1) kräver hög prestanda och lagringsutrymme. Prova på inspelningsenheten före sändning.

Matchdata från [SHL](https://www.shl.se/article/r12atmy-403dd/view) och [Allsvenskan Fantasy](https://fantasy.allsvenskan.se/entry/45484/event/19). Skotten i spelet är simuleringar. Klubbmärken från [FBK](https://sportality.cdn.s8y.se/team-logos/fbk1_fbk.svg), [LHF](https://sportality.cdn.s8y.se/team-logos/lhf1_lhf.svg), [Hammarby](https://fantasy.allsvenskan.se/img/badges/badge_1987.png) och [AIK](https://fantasy.allsvenskan.se/img/badges/badge_195.png) tillhör sina respektive klubbar. Fristående demo utan officiellt samarbete. Referenser för styrningen är [NHL 25](https://www.ea.com/games/nhl/nhl-25/news/nhl-25-playstation-controls) och [FIFA 23](https://www.ea.com/news/pitch-notes-fifa-23-gameplay-deep-dive). Barlow Condensed distribueras med OFL-licens. Testa med Node 24 och `node shootout/rules.test.mjs`.

## Slutomgången och Mobilstudion

**Slutomgången** öppnas från startsidan eller efter quizets tredje fråga i Mobilstudion. Spelet innehåller tre omspel och hela matcher i två komprimerade halvlekar, med 22 spelare på planen. Använd styrspaken på mobilen eller WASD på datorn. Passa med J, slå en djupledsboll med L, håll K för skottkraft, pressa med E och byt spelare med Q. Taktikvalen byter lagform med och utan boll. Efter matchen visas det spelade utfallet bredvid den historiska matchstatistiken.

Matcherna gäller [Allsvenskans omgång 30 den 29 november 2026](https://www.svenskfotboll.se/nyheter/serier/2026/09/allsvenskans-slutomgangar-spikade/). Matchsiffrorna kommer från FotMob och den fullständiga resultatlistan ligger under **Alla resultat i omgång 30**. Spelarna och arenorna är 3D-modeller för spelet. Omslagsbilden är en illustration. Förlagorna för spelmekaniken är [FIFA 23:s passnings- och avslutsmekanik](https://www.ea.com/news/pitch-notes-fifa-23-gameplay-deep-dive) och [Football Managers lagformer med och utan boll](https://www.footballmanager.com/fm26/features/possession-out-possession-fm26s-new-tactical-evolution).

För TV-läge väljer producenten **Fyra mobiler**. Lagen skannar koden och styr ett 29 sekunder långt anfall vardera på storbilden från samma utgångsläge. Mål ger tre poäng och skott på mål utan mål ger en poäng. Matchrummet lever så länge TV-fliken är öppen. Piloten skickar krypterad speltrafik genom EMQX:s publika testrelä med WebSocket. Enskilt spel använder ingen matchanslutning. Three.js 0.160.1, MQTT.js 5.10.4 och QR Code Generator 1.4.4 ligger lokalt med licensfiler.

**Mobilstudion** öppnas via `?view=studio`. Välj kamera och mikrofon och tryck **Spela och spela in**. Quizet och det valda sportmomentet komponeras med deltagarbilden i programfilen. Med **Virtuell studiobakgrund** läggs den frilagda personen framför studiomiljön. Om modellen laddar eller är otillgänglig tonas kameran in mjukt i samma studiobild. Inspelningen görs lokalt i 720p eller i 4K när det valet är aktiverat. När finalresultatet har visats kan du förhandsvisa, dela eller hämta filmen. Safari använder MP4 när kodaren stöder det.

Producentläget stödjer en eller två kameror och exporterar hela programmet samt en reel per lag. Sidan spelar in och klipper lokalt i webbläsaren. Webbversionen läser filmerna från `assets` när de behövs. Publikljudet kommer från [Riancodgamer på Freesound](https://freesound.org/people/Riancodgamer/sounds/414985/) under CC0. Logotypfilen kommer från [O’Learys Groups pressarkiv](https://www.mynewsdesk.com/se/olearysgroup/images/olearys-logo-cmyk-2758051).

[Öppna demon](https://tryggspel.github.io/destination-game-night/)

I demon finns filmkällor och licenser under [Filmklipp och källor](https://tryggspel.github.io/destination-game-night/?view=filmcredits). Champions League-klippet visar uppvärmning inför Ajax–Real Madrid 2019 och kommer från Real Madrid under CC BY 3.0. AHL-klippet kommer från WMrapids under CC0. Övrig ny frågefilm kommer från Pexels.
