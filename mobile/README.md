# FitDomek: aplikacja do App Store i Google Play

To jest aplikacja klientki z `frontend/src/clientapp`, opakowana w Capacitor.
Dane bierze z serwera na Railway, a jego adres jest w `frontend/.env.mobile` (`VITE_API_BASE`).
Gdy strona przejdzie na własną domenę, zmień ten adres i zbuduj aplikację od nowa.

Klientka loguje się e-mailem i hasłem, które ustawia w aplikacji po pierwszym otwarciu swojego
linku z panelu (Plany online → link klientki). Zamiast tego może też wkleić sam link albo kod
z końcówki `?k=`, albo obejrzeć aplikację na danych demo.

## Czego potrzebujesz

- **iPhone:** komputer Mac z Xcode i konto Apple Developer (99 USD rocznie).
- **Android:** Android Studio (Mac, Windows albo Linux) i konto Google Play Console (25 USD jednorazowo).
- Node.js 20 lub nowszy.

## Budowanie

```bash
cd mobile
npm install
npm run build        # buduje aplikację klientki i kopiuje ją do projektów iOS i Android
```

Potem otwórz projekt w narzędziu danej platformy:

```bash
npm run ios          # otwiera Xcode
npm run android      # otwiera Android Studio
```

- **Xcode:** wybierz swój zespół w *Signing & Capabilities*, a potem *Product → Archive* i wyślij do App Store Connect.
- **Android Studio:** *Build → Generate Signed App Bundle* (plik .aab) i wgraj go w Google Play Console.

## Ikony i ekran startowy

Źródła są w `assets/`: ikona 1024×1024 i ekran startowy 2732×2732, w jasnej i ciemnej wersji.
Po ich zmianie uruchom `npm run assets`.

## Dane aplikacji

- Identyfikator: `pl.fitdomek.app`, nazwa: FitDomek (w `capacitor.config.ts`).
- Numer wersji zmieniasz w Xcode (*General → Version / Build*) i w `android/app/build.gradle` (`versionName`, `versionCode`) przed każdą wysyłką.

## Co przygotować do sklepów

- polityka prywatności pod stałym adresem (aplikacja zapisuje treningi, posiłki, wodę i wagę klientki);
- zrzuty ekranu z telefonu;
- konto testowe dla recenzenta Apple: podaj mu link klientki demo albo napisz, że wystarczy przycisk „Zobacz aplikację na przykładzie”.
