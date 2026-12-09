# Könyvespolc

Gyors, mobilra optimalizált, nyílt forráskódú (MIT) **PWA otthoni könyvnyilvántartó**. Használható önállóan egyetlen eszközön (IndexedDB), vagy **GitHub Pages + Supabase (PostgreSQL)** párossal több telefonról és gépről szinkronizálva.

## Főbb funkciók

- **Kamerás ISBN vonalkód-olvasó**: Androidon, iOS-en és asztali gépen is működik (`@zxing/browser`), zseblámpa/vaku támogatással.
- **Sorozatszkennelés mód**: Egy teljes polcot percek alatt beolvashatsz egymás után, automatikus polccímkével és duplikátum-figyelmeztetéssel.
- **Automatikus könyvadat-lekérés**: ISBN vagy cím/szerző alapján lekéri a címet, szerzőt, kiadót, évet, oldalszámot és borítóképet (Google Books + Open Library).
- **Villámgyors, ékezetfüggetlen keresés**: A `gyuruk` beírására is megtalálja a *Gyűrűk Urát*, szűrhető polc, olvasási státusz, címke és kölcsönadás szerint.
- **Polcok és kölcsönadások követése**: Látható, melyik könyv hol van otthon, vagy éppen kinél van kölcsönben, egyérintéses visszavétellel.
- **Családi védelem**: Supabase Auth bejelentkezés (opcionális előre beállított közös családi e-maillel, így csak a jelszó/PIN kell) + helyi gyors-PIN zárolás.
- **Offline PWA gyorsítótár és export**: Telepíthető telefon főképernyőre, offline is böngészhető a katalógus, és bármikor exportálható JSON vagy Excel-kompatibilis CSV formátumba.

## Gyors indítás helyben

```bash
npm install
npm run dev
```

A projekt Supabase beállítás nélkül is azonnal működik **Helyi módban** (IndexedDB), így rögtön kipróbálható.

## Felhős szinkron beállítása (Supabase – ingyenes csomag)

1. Hozz létre egy ingyenes projektet a [Supabase](https://supabase.com/) oldalon.
2. Nyisd meg a **SQL Editor** menüt, másold be a [`supabase/schema.sql`](supabase/schema.sql) teljes tartalmát és futtasd le. Ez létrehozza a `books` táblát, a teljes szöveges keresési indexeket (FTS + `pg_trgm`) és a fiókszinten elkülönített Row Level Security (`auth.uid() = created_by`) szabályokat — így még több fiók esetén sem keverednek össze a könyvtárak.
3. Az **Authentication → Users** menüben hozz létre egy közös családi felhasználót (pl. `csalad@pelda.hu` és egy jelszó / PIN). *(Javasolt az **Authentication → Providers → Email** alatt kikapcsolni a nyilvános regisztrációt, hogy kívülről ne tudjon más regisztrálni.)*
4. Másold a `.env.example` fájlt `.env` névre, és töltsd ki a Supabase URL-t és Anon Key-t — vagy add meg közvetlenül az app **Beállítások → Supabase kapcsolat beállítása** menüjében. Ezt követően az app helyben generál egy **Családi beállító linket és QR-kódot** (`#setup=...` URL fragmenttel), amellyel a család többi telefonján begépelés nélkül beállítható a kapcsolat.

## Publikálás GitHub Pages-re

A repó tartalmaz egy kész [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) munkafolyamatot:

1. A GitHub repóban nyisd meg a **Settings → Pages** menüt, és válaszd a **Source: GitHub Actions** opciót.
2. A **Settings → Secrets and variables → Actions** alatt add meg ezeket a secret-eket:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_FAMILY_EMAIL` *(opcionális: ha megadod, belépéskor csak a jelszót/PIN-t kéri az app)*
3. Pusholj a `main` ágra — a GitHub Actions automatikusan lefordítja és publikálja a PWA-t.

## Tesztelés és build

```bash
npm test
npm run build
```

## Licenc

[MIT](LICENSE)
