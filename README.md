# Destination Game Night

Spelbar pilotdemo för O’Learys Karlstad med tre bildledtrådar och sju frågor, varav fyra om matcher i Champions League, SHL, Allsvenskan och NHL. Välj **Starta TV-demon** för automatisk visning eller **Spela med fyra lag** för att styra spelet från kontrollrummet.

**Slutomgången** öppnas från startsidan eller efter quizets tredje fråga. Spelet innehåller tre omspel och hela matcher i två komprimerade halvlekar, med 22 spelare på planen. Använd styrspaken på mobilen eller WASD på datorn. Passa med J, slå en djupledsboll med L, håll K för skottkraft, pressa med E och byt spelare med Q. Taktikvalen byter lagform med och utan boll. Efter matchen visas det spelade utfallet bredvid den historiska matchstatistiken.

Matcherna gäller [Allsvenskans omgång 30 den 29 november 2026](https://www.svenskfotboll.se/nyheter/serier/2026/09/allsvenskans-slutomgangar-spikade/). Matchsiffrorna kommer från FotMob och den fullständiga resultatlistan ligger under **Alla resultat i omgång 30**. Spelarna och arenorna är 3D-modeller för spelet. Omslagsbilden är en illustration. Förlagorna för spelmekaniken är [FIFA 23:s passnings- och avslutsmekanik](https://www.ea.com/news/pitch-notes-fifa-23-gameplay-deep-dive) och [Football Managers lagformer med och utan boll](https://www.footballmanager.com/fm26/features/possession-out-possession-fm26s-new-tactical-evolution).

För TV-läge väljer producenten **Fyra mobiler**. Lagen skannar koden och styr ett 29 sekunder långt anfall vardera på storbilden från samma utgångsläge. Mål ger tre poäng och skott på mål utan mål ger en poäng. Matchrummet lever så länge TV-fliken är öppen. Piloten skickar krypterad speltrafik genom EMQX:s publika testrelä med WebSocket. Enskilt spel använder ingen matchanslutning. Three.js 0.160.1, MQTT.js 5.10.4 och QR Code Generator 1.4.4 ligger lokalt med licensfiler.

**Mobilstudion** öppnas via `?view=studio`. Välj kamera och mikrofon och tryck **Spela och spela in**. Quizet och Slutomgångens 3D-match komponeras med deltagarbilden i programfilen. Med **Virtuell studiobakgrund** läggs den frilagda personen framför studiomiljön. Om modellen laddar eller är otillgänglig tonas kameran in mjukt i samma studiobild. Inspelningen görs lokalt i 720p. När finalresultatet har visats kan du förhandsvisa, dela eller hämta filmen. Safari använder MP4 när kodaren stöder det.

Producentläget stödjer en eller två kameror och exporterar hela programmet samt en reel per lag. Sidan spelar in och klipper lokalt i webbläsaren. Webbversionen läser filmerna från `assets` när de behövs. Publikljudet kommer från [Riancodgamer på Freesound](https://freesound.org/people/Riancodgamer/sounds/414985/) under CC0. Logotypfilen kommer från [O’Learys Groups pressarkiv](https://www.mynewsdesk.com/se/olearysgroup/images/olearys-logo-cmyk-2758051).

[Öppna demon](https://tryggspel.github.io/destination-game-night/)

I demon finns filmkällor och licenser under [Filmklipp och källor](https://tryggspel.github.io/destination-game-night/?view=filmcredits). Champions League-klippet visar uppvärmning inför Ajax–Real Madrid 2019 och kommer från Real Madrid under CC BY 3.0. AHL-klippet kommer från WMrapids under CC0. Övrig ny frågefilm kommer från Pexels.
