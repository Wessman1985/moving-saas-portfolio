# Moving SaaS MVP

Separat Next.js-projekt med App Router, TypeScript, PostgreSQL, Prisma ORM 7 och Better Auth. Startsidan visar projektets flöde. Better Auth har en serverrutt och stöd för e-post och lösenord. Jobbvyer, serveråtgärder för statusbyten och PDF-utskrift hör till nästa steg i MVP:n.

## Installation

Använd Node.js 22 (minst 22.12) eller Node.js 24 LTS och en PostgreSQL-server. Skapa en tom utvecklingsdatabas, exempelvis `moving_saas`. Kör sedan från projektmappen i PowerShell.

```powershell
npm install
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Fyll i `DATABASE_URL` och klistra in den genererade hemligheten i `BETTER_AUTH_SECRET` i `.env`. Ändra `BETTER_AUTH_URL` om appen körs på en annan adress. Vid poolad databasanslutning anger du också `DIRECT_URL` för migreringar. Projektet använder en gemensam databas för en flyttfirma.

Clearingnummer och bankkontonummer krypteras med en nyckel som härleds från `STAFF_BANK_SECRET` (minst 32 tecken) eller, om den saknas, från `BETTER_AUTH_SECRET`. Spara den valda hemligheten tillsammans med återställningsrutinen för databasen. Efter att bankuppgifter sparats behövs samma hemlighet för att läsa dem.

```powershell
npm run db:validate
npm run db:migrate
npm run db:generate
npm run dev
```

Öppna [startsidan](http://localhost:3000). Utvecklingsmigreringar kräver en skuggdatabas. PostgreSQL-användaren behöver kunna skapa den, eller så kan du ange `shadowDatabaseUrl` i `prisma.config.ts` för en separat, tom skuggdatabas.

## Migreringar

Startmigrationen ligger i `prisma/migrations` och skapar samtliga tabeller, index och SQL-kontroller. För nya schemaändringar kör du `npm run db:migrate -- --name beskriv_andringen` och därefter `npm run db:generate`. Versionshantera migrationsfilerna. Använd `npm run db:deploy` för att applicera godkända migreringar i produktion och `npm run build` för att generera klienten och bygga appen. `npm run typecheck` kontrollerar typerna.

Anslutningssträngen för Prisma CLI ligger i `prisma.config.ts`. Next.js läser miljövariablerna för appen och Prisma Client ansluter med `@prisma/adapter-pg`. Better Auth-tabellerna följer med Prisma-migrationen.

## Statusflöde

| Från | Till | Data som sparas |
| --- | --- | --- |
| `QUOTE` | `QUOTE` | Vid utskick sätts `quoteStatus = SENT` och `quoteSentAt`. |
| `QUOTE` | `WORK_ORDER` | När offerten accepteras sätts `quoteStatus = ACCEPTED` och `quoteAcceptedAt` vid samma skrivning. Uppdraget behåller sitt ID. |
| `WORK_ORDER` | `COMPLETED` | Arbetsledaren markerar flytten som utförd. Tilldelad personal kan sedan signera sin egen tid. |
| `COMPLETED` | `APPROVED` | Registrera faktisk tid för timpris och spara kundens namnförtydligande i `approvedByName` tillsammans med `approvedAt`. |
| `APPROVED` | `INVOICE_READY` | Beräkna underlaget, spara `invoiceSnapshot` och `invoicePreparedAt` och byt status i samma transaktion. |

SQL-kontrollerna validerar uppdragets sparade tillstånd. När serveråtgärderna byggs ska de också kontrollera föregående status vid uppdateringen. Läs underlagsdata och byt status i en serialiserbar transaktion och hantera samtidighetskonflikter. Vid upprepad begäran hämtar servern det redan sparade underlaget. Utskriften bör läsa snapshoten, så att senare ändringar av kund eller uppdragsrader inte påverkar den.

## Priser och fakturasnapshot

Alla priser anges exklusive moms i SEK. Ett uppdrag har antingen `fixedPrice` eller `hourlyRate`. Uppskattad och faktisk arbetstid anges i hela minuter. Vid timpris beräknas arbetsraden som timpris gånger faktisk tid delad med 60. `JobItem` representerar material eller tillägg med egen mängd, à-pris och momssats. Arbetsraden använder `laborVatPercent`.

Beräkna med Prisma Decimal. Avrunda varje rads belopp exklusive moms och därefter radens moms till två decimaler med halv uppåt. Summera de avrundade raderna. Spara decimalvärden som strängar i JSON och datum i ISO-format.

Snapshot version 1 bör innehålla `version`, `currency`, `jobId`, titel, adresser, kundens namn och faktureringsuppgifter, prisform, faktisk tid, godkännandets namn och tid samt rader med beskrivning, mängd, enhet, à-pris, momssats och radbelopp. Spara också totalsummorna exklusive moms, moms och inklusive moms. Kontrollera JSON-formatet i serveråtgärden innan underlaget skrivs.

`Customer` stödjer privatpersoner och företag. `Vehicle` är valfritt på uppdrag. Checklistan sorteras efter `position` och varje punkt är klar när `completedAt` har ett värde.

## Körtid mellan uppdrag

För automatisk körtid i Sverige, ange en HERE-nyckel med åtkomst till Geocoding & Search och Routing i `.env` som `HERE_API_KEY`, och starta om Next.js. Flyttadresserna används som indata till HERE. Registrera fordonets höjd och totalvikt under **Fordon** och välj fordon och eventuell släpvagn under **Planering** på uppdraget. Körtiden räknas för en gemensam dagsplan, med startklockslag för varje etapp. Lämna de manuella fälten tomma för automatisk ruttberäkning. När en rutt inte kan beräknas anger du föregående slutadress och tiden till nästa etapp manuellt. Beräkningen använder uppskattad körtid utan tidsberoende trafik. Kontrollera kombinationens mått och vikt manuellt när släpet påverkar vägvalet.

## Inloggning och personal

1. Kör `npm run db:deploy` för att lägga till användarroller. Befintliga konton får rollen `staff`.
2. Ange en slumpmässig startnyckel som `BOOTSTRAP_ADMIN_TOKEN` i `.env` och starta om appen vid behov. Generera till exempel en nyckel med `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.
3. Öppna `/setup`, ange startnyckeln och välj e-post och lösenord för den första administratören. När ett administratörskonto finns stängs installationssidan. Därefter kan du ta bort startnyckeln ur `.env`.
4. Logga in som administratör och skapa personalkonton under **Personal**. Administratören väljer ett lösenord per konto och förmedlar det separat till medarbetaren. Självregistrering är avstängd.
5. Tilldela personal på ett uppdrag. Medarbetare kan logga in och se sina tilldelade arbetsorder under **Mina uppdrag**. Kundregister, fakturaunderlag, fordonsadministration och bokningsåtgärder kräver administratörsrollen.
