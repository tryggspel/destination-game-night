# Destination Game Night

Spelbar pilotdemo för O’Learys Karlstad med tre bildledtrådar och sju frågor, varav fyra om matcher i Champions League, SHL, Allsvenskan och NHL. Välj **Starta TV-demon** för automatisk visning eller **Spela med fyra lag** för att styra spelet från kontrollrummet.

**Spela anfallet** är en separat bonusmatch som också kan öppnas efter quizets tredje fråga. Välj **Spela själv** på mobilen för att prova alla fyra roller mot datorlag. För fyra lag öppnar producenten **Spela med fyra mobiler** på TV-datorn. Lagen skannar QR-koden och tar varsitt lagnummer. De har 20 sekunder på sig att låsa sina drag. Roller roterar under fyra anfall och bonusmatchen har en egen poängtavla. När ni stänger bonusmatchen kan ni fortsätta quizet.

Matchrummet har ingen inloggning och lever så länge TV-fliken är öppen. Piloten skickar krypterad speltrafik över EMQX:s publika testrelä med WebSocket. TV-fliken håller i matchen. Ensamläget kräver ingen matchanslutning. Biblioteken MQTT.js 5.10.4 och QR Code Generator 1.4.4 ligger lokalt med licensfiler under `attack/vendor/`.

**Mobilstudion** öppnas via `?view=studio`. Välj främre eller bakre kameran, tillåt kamera/mikrofon och tryck **Spela och spela in**. Spela resmålet, sju frågor och bonusmatchen mot tre datorlag, eller registrera fyra riktiga lags svar på samma iPhone. Inspelningen stannar efter finalresultatet. Förhandsvisa eller spara hela programmet via **Dela eller spara filmen** eller hämtningslänken. Aktivera **Virtuell studiobakgrund** för att frilägga personen och lägga studion bakom kamerabilden. Samma bild hamnar i programfilen. Bildanalysen körs lokalt. Första gången hämtas den versionslåsta MediaPipe-modellen via jsDelivr. Under laddning, eller om friläggningen inte kan starta, visas kameran i en studioruta. Inspelningen görs lokalt i webbläsaren. Håll studion i förgrunden medan ni spelar. Safari använder MP4 när kodaren stöder det.

Producentläget stödjer en eller två kameror och exporterar hela programmet samt en reel per lag. Sidan spelar in och klipper lokalt i webbläsaren. Webbversionen läser filmerna från `assets` när de behövs. Publikljudet kommer från [Riancodgamer på Freesound](https://freesound.org/people/Riancodgamer/sounds/414985/) under CC0. Logotypfilen kommer från [O’Learys Groups pressarkiv](https://www.mynewsdesk.com/se/olearysgroup/images/olearys-logo-cmyk-2758051).

[Öppna demon](https://tryggspel.github.io/destination-game-night/)

I demon finns filmkällor och licenser under [Filmklipp och källor](https://tryggspel.github.io/destination-game-night/?view=filmcredits). Champions League-klippet visar uppvärmning inför Ajax–Real Madrid 2019 och kommer från Real Madrid under CC BY 3.0. AHL-klippet kommer från WMrapids under CC0. Övrig ny frågefilm kommer från Pexels.
