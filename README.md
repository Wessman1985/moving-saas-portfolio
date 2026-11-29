# Moving SaaS

[![CI](https://github.com/Wessman1985/moving-saas-portfolio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Wessman1985/moving-saas-portfolio/actions/workflows/ci.yml)
[![Secret scanning](https://github.com/Wessman1985/moving-saas-portfolio/actions/workflows/gitleaks.yml/badge.svg?branch=main)](https://github.com/Wessman1985/moving-saas-portfolio/actions/workflows/gitleaks.yml)

Moving SaaS är ett webbaserat verksamhetssystem för en mindre flyttfirma. Det samlar kundens offertförfrågan, fordonsplanering, arbetsorder, tidrapportering och fakturaunderlag i samma flöde.

## Om projektet

Projektet är ett självständigt portfolio- och utvecklingsprojekt
som kombinerar min tidigare yrkeserfarenhet inom transport och
flyttbranschen med min pågående utbildning inom webbutveckling.

Målet är att digitalisera arbetsflöden som traditionellt hanteras
manuellt, minska administrativt dubbelarbete och förkorta tiden
mellan utfört uppdrag och färdigt fakturaunderlag.

Projektet utvecklas med fokus på:

- Fullstackutveckling med moderna webbtekniker.
- Användarvänliga och mobilanpassade gränssnitt.
- Datamodellering och serverbaserad validering.
- Autentisering och rollbaserad behörighetskontroll.
- Automatiserade kvalitets- och säkerhetskontroller.
- Strukturerad versionshantering och CI.

Detta repository är en separat portfolioversion av ett
pågående utvecklingsprojekt.

## Projektstatus

Projektet är en fungerande MVP under fortsatt utveckling.
Det är avsett att demonstrera ett sammanhängande
verksamhetsflöde, teknisk arkitektur och praktisk
fullstackutveckling.

Planerade vidareutvecklingsområden:

- Integration med externa ekonomisystem, exempelvis Fortnox.
- Utökade automatiserade enhets- och integrationstester.
- Fördjupad säkerhets- och tillgänglighetsgranskning.
- Vidareutveckling av användarupplevelsen.

## Från förfrågan till fakturaunderlag

1. Kunden skickar en offertförfrågan via `/offertforfragan`.
2. Arbetsledaren öppnar förfrågan, skapar en förifylld offert och väljer pris, betalningssätt och fordon. Kunden kan acceptera offerten via en länk.
3. Vid accept kontrolleras bokningskapaciteten på nytt. Appen skapar arbetsordern och sparar den offertversion kunden accepterade.
4. Föraren ser fordonets tilldelade arbetsorder i en surfplatteanpassad vy. Där går det att öppna Google Maps, ringa kunden och registrera ankomst och avslut för lastning och lossning.
5. Arbetsledaren markerar flytten som utförd, registrerar kundens godkännande och skapar ett utskriftsbart fakturaunderlag.

## Roller

| Roll       | Åtkomst                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------- |
| Personal   | Egna tilldelade arbetsorder och egen tidrapport, inklusive rast och övrig arbetstid.                                |
| Admin      | Offertförfrågningar, offerter, kunder, arbetsorder, fordon och planering.                                           |
| Superadmin | Adminfunktionerna samt rollhantering, fordonskonton, bankuppgifter och granskning av tidrapporter och löneunderlag. |
| Fordon     | Arbetsorder tilldelade det fordon som är kopplat till kontot.                                                       |

## Tekniska beslut

- **Next.js App Router, React och TypeScript** för gränssnitt och serveråtgärder. **Zod** validerar bland annat offertförfrågningar, kunduppgifter, fordon och planering på servern.
- **PostgreSQL och Prisma ORM 7** för datamodell, migreringar och transaktioner. **Better Auth** hanterar konton och sessioner. Behörighet kontrolleras på servern.
- **Bokning per fordon.** Arbets- och körtid räknas per dag. Offertaccept kontrollerar kapacitet och överlappning innan status ändras.
- **Sparade offert- och fakturaversioner.** Kundens accept sparas med den visade offertversionen. Fakturaunderlaget bygger på en sparad kopia av kunduppgifter, priser och belopp, så att senare ändringar i kundregistret inte ändrar underlaget.
- **Separat tidrapportering och debitering.** Personalens tid avrundas per dag efter rastavdrag. Nya timprisofferter debiteras per påbörjad halvtimme per uppdrag.

## Kör lokalt

Node.js 24 LTS rekommenderas för utveckling och används även i CI. Node.js 22.12 eller senare inom Node 22-serien stöds också. Du behöver dessutom en tom PostgreSQL-databas. Kör i projektmappen:

```powershell
npm ci
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Ange databasanslutningen i `DATABASE_URL` och använd den genererade hemligheten som `BETTER_AUTH_SECRET`. Kör nyckelkommandot en gång till för att få en separat `BOOTSTRAP_ADMIN_TOKEN`. `BETTER_AUTH_URL` är förifylld med `http://localhost:3000` i exempelkonfigurationen.

```powershell
npm run db:deploy
npm run db:generate
npm run dev
```

Öppna [installationssidan](http://localhost:3000/setup) och skapa det första superadminkontot med startnyckeln. Ta sedan bort `BOOTSTRAP_ADMIN_TOKEN` ur din lokala konfiguration. Öppna [appen](http://localhost:3000) och logga in.

- `HERE_API_KEY` är valfri. Den används för automatisk körtidsberäkning och för att jämföra en ankomstposition med uppdragets adress. Det finns stöd för manuell körtid.
- `STAFF_BANK_SECRET` är en valfri separat hemlighet, minst 32 tecken, för kryptering av clearing- och kontonummer. Om den saknas används `BETTER_AUTH_SECRET` för att härleda nyckeln. Behåll ursprungshemligheten för att kunna läsa krypterade uppgifter vid återställning.
- `DIRECT_URL` kan användas för migreringar om `DATABASE_URL` går via en anslutningspool.

Kör `npm run typecheck` för typkontroll och `npm run build` för produktionsbygge. För nya databasändringar används `npm run db:migrate -- --name beskriv_andringen`. Det kommandot kräver en skuggdatabas. Befintliga migreringar appliceras med `npm run db:deploy`.

## Automatiska kontroller

Projektet använder GitHub Actions för kontinuerlig integration (CI), kodkvalitet och säkerhetskontroller.

### Continuous Integration (CI)

Vid pull requests till `main` och push till `main` körs följande kontroller:

1. Installation av beroenden med `npm ci`.
2. Validering av Prisma-schemat.
3. Databasmigreringar mot en tillfällig PostgreSQL-databas.
4. ESLint med nolltolerans mot varningar och fel.
5. Separat TypeScript-kontroll.
6. Produktionsbygge av Next.js.
7. Automatiserade smoke tests av publika och skyddade sidor.

Testdatabasen och autentiseringshemligheten skapas för varje körning.

### Säkerhet och beroendehantering

- **Gitleaks:** Separat workflow för automatisk skanning av Git-historiken efter lösenord, API-nycklar och andra hemligheter.
- **Dependabot Alerts:** Övervakning av kända säkerhetssårbarheter i projektets beroenden.
- **Dependabot Security Updates:** Automatiska pull requests för säkerhetsuppdateringar.
- **Dependabot Malware Alerts:** Varningar om identifierade skadliga beroenden.
- **Dependabot Version Updates:** Veckovisa, grupperade beroendeuppdateringar för npm och GitHub Actions. Större npm-versionsuppgraderingar hanteras manuellt.
- **Begränsade CI-behörigheter:** GitHub Actions använder skrivskyddad åtkomst till repositoryt.

### GitHubs inbyggda säkerhetsfunktioner

Portfolioversionen använder även GitHubs inbyggda säkerhetsfunktioner:

- CodeQL för automatisk säkerhetsanalys av JavaScript, TypeScript och GitHub Actions.
- Secret Protection för kontinuerlig upptäckt av exponerade hemligheter.
- Push protection för att blockera pushar som innehåller identifierbara hemligheter av typer som GitHub stöder.

Vid den första verifieringen efter publicering visade både CodeQL
och GitHub Secret scanning noll öppna varningar.

Automatiserade kontroller kompletterar manuell granskning,
men ersätter inte en fullständig säkerhetsrevision.

### Manuell testning

- 35 genomförda manuella testkörningar, samtliga godkända (2026-11-29).
- Funktionell testning av autentisering, sessionshantering och rollbaserad behörighetskontroll.
- Kontroll av direktåtkomst till skyddade resurser.
- Validering av ogiltiga offert- och ankomstlänkar.
- Kontroll av åtkomstbegränsningar för personal.

Resultaten gäller de testade scenarierna och utgör inte en fullständig säkerhetsgranskning.

[Fullständig sammanfattning av testomgången](docs/manual-test-report.md)

### Lokala kvalitetskontroller

Följande kommandon kan köras lokalt före commit eller push:

```powershell
npm ci
npm run db:validate
npm run lint
npm run typecheck
npm run build
gitleaks git --redact=100 --log-opts="--all -m" .
```

Utvecklingsmiljön använder Node.js 24 LTS.

CI- och säkerhetskontrollerna är verifierade i GitHub Actions.
Dependabot-uppdateringar granskas och testas före merge,
med automatiska kontroller både på pull requests och efter merge till main.

## Tillgänglighet i offertflödet

- I kundformuläret har tangentbordsordningen och synligt fokus testats manuellt. Windows Skärmläsare läste upp felmeddelandet för saknat organisationsnummer.
- Formuläret kontrollerades även vid 200 % zoom och 320 CSS-pixlars bredd. Feltexten vid organisationsnumret var läsbar i den smala vyn.
- På kundens offertlänk är pris- och betalningssammanfattningen kopplad till acceptknappen. Efter bokning flyttas fokus till bekräftelsen, som lästes upp i det manuella testet med Windows Skärmläsare.

Kontrollerna omfattar de beskrivna stegen i offertflödet.

## Kort portfolio-demo

[Öppna demoscenariot](docs/portfolio-demo.md) för fiktiva uppgifter, förväntade resultat och ett manus på 3–5 minuter.

1. Skicka en förfrågan från [kundformuläret](http://localhost:3000/offertforfragan) med en fiktiv kund.
2. Öppna **Offertförfrågningar** i adminvyn. Skapa en offert med datum, klockslag, planerad tid, pris och betalningssätt. Koppla ett fordon och kopiera offertlänken.
3. Öppna länken i ett privat webbläsarfönster och acceptera offerten. Visa arbetsordern via ett konto som superadmin har kopplat till fordonet.
4. Markera flytten som utförd, registrera faktisk arbetstid och kundens godkännande, och öppna fakturaunderlaget för utskrift.

Kundlänkar som ska öppnas på andra enheter kräver att appens adress går att nå där. För ankomstregistrering på en surfplatta krävs HTTPS och platsbehörighet. Betalningssätt sparas i offerten. Betalningen hanteras utanför appen och kundgodkännandet registreras manuellt av arbetsledaren.
