# Moving SaaS i portfolion

Moving SaaS är ett verksamhetssystem för en mindre flyttfirma. Det knyter ihop kundens offertförfrågan med bokning, körning och fakturaunderlag. Arbetsledaren kan återanvända kundens uppgifter genom hela flödet och föraren får en egen vy för sitt fordon.

Projektet är byggt med Next.js, TypeScript, PostgreSQL, Prisma 7, Better Auth och Zod. Två beslut att lyfta är att samma fordon inte kan dubbelbokas vid accept och att löneuppgifter bara är tillgängliga för superadmin.

## Förbered demon

Använd en separat lokal demodatabas och följ [startinstruktionerna](../README.md#kör-lokalt). Skapa ett superadminkonto via `/setup` och lägg sedan in följande under **Fordon** och **Personal**. Välj egna lösenord för demokontona.

| Uppgift | Demovärde |
| --- | --- |
| Fordon | Demo Scania, registrering DEM001, tung lastbil, 340 cm, 12 000 kg |
| Fordonskonto | fordon@example.test |
| Medarbetare | Alex Demo, personal@example.test |
| Kund | Kim Demo, kim@example.test, 0700000000 |
| Flytt från | Demogatan 12, 591 00 Motala |
| Flytt till | Exempelvägen 5, 595 00 Mjölby |
| Datum och tid | Samma dag för lastning och lossning. Lastning kl. 08.00. Använd dagens datum för att visa uppdraget under Dagens körningar. |
| Pris och betalning | Timpris 500 kr exkl. moms, faktura 10 dagar |
| Uppskattad och faktisk tid | Uppskatta 4 tim 30 min i offerten. Ange 4 tim 29 min efter flytten. |

Koppla fordonskontot till DEM001. Ha adminvyn, kundformuläret och fordonsvyn redo i separata webbläsarprofiler eller privata fönster så att rätt konto används i varje vy. Låt GPS och samtal vara extramoment som bara visas i en miljö där enheten kan testa dem.

## Manus på 3–5 minuter

1. **Kundens förfrågan.** Öppna `/offertforfragan`, skicka in demouppgifterna och visa mottagningsbeskedet. Visa sedan förfrågan i admininkorgen.
2. **Offert och accept.** Klicka på **Granska och skapa offert** och visa de förifyllda uppgifterna. Lägg till datum, tid, fordon och pris enligt tabellen. Kopiera offertlänken och acceptera i kundens fönster. Visa att offerten blir en arbetsorder.
3. **Fordonsvyn.** Öppna arbetsordern som Demo Scania. Visa adressknapparna och markera lastning och lossning som avslutade. Visa att samma checklista uppdateras i adminvyn.
4. **Fakturaunderlaget.** Markera flytten som utförd, registrera arbetstid och kundens godkännande. Öppna fakturaunderlaget. Visa faktisk tid på **4 tim 29 min**, debiterad tid på **4 tim 30 min** och totalen **2 812,50 kr inkl. moms**. Visa utskriftsförhandsvisningen.

För att köra demon igen på samma datum kan du använda ett annat demofordon eller välja ett ledigt klockslag. En tidigare arbetsorder kan fortfarande påverka kapacitetskontrollen.

## Skärmbilder till portfolion

Ta skärmbilder från demodatabasen av **inkorgen**, **fordonsvyn** och **fakturaunderlaget**. Använd de fiktiva uppgifterna ovan och ta bilden av kundofferten utan att visa engångslänken i adressfältet.
