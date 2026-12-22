// ─────────────────────────────────────────────────────────────────────────────
// Dane studia FitDomek — domyślne treści landing page.
// Ceny, e-mail, godziny i linki social media edytujesz w panelu: /panel → „Strona”
// (wartości z panelu nadpisują te poniżej).
// Pola z `null` są jeszcze do uzupełnienia (np. ceny) — strona pokazuje wtedy
// neutralny tekst zamiast zmyślonej wartości.
// ─────────────────────────────────────────────────────────────────────────────

export const SITE = {
  name: "FitDomek",
  tagline: "Studio treningowe dla kobiet",
  phone: "669 910 767",
  phoneHref: "tel:+48669910767",
  address: "Astrowa 4, 80-297 Rębiechowo",
  area: "Rębiechowo · Żukowo · Gdańsk",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=FitDomek+Astrowa+4+R%C4%99biechowo",
  googleRating: "5,0",
  // TODO: uzupełnij, jeśli chcesz pokazać e-mail / Instagram / Facebook / godziny otwarcia
  email: null as string | null,
  instagram: null as string | null,
  facebook: null as string | null,
  hours: null as string | null,
};

export type ServiceId = "online" | "personal" | "group";

export interface Offer {
  id: ServiceId;
  title: string;
  lead: string;
  points: string[];
  price: string | null; // TODO: wpisz np. "od 249 zł / mies."
  cta: string;
  featured?: boolean;
  badge?: string;
}

export const OFFERS: Offer[] = [
  {
    id: "online",
    title: "Prowadzenie online",
    lead: "Plan rozpisany pod Ciebie i trenerka w kieszeni — trenujesz w domu, na siłowni albo w podróży.",
    points: [
      "Plan treningowy dopasowany do celu, sprzętu i grafiku",
      "Aplikacja FitDomek: plan, timer przerw, dziennik diety i wody",
      "Mapa mięśni pokazująca, co już wytrenowałaś",
      "Analiza techniki z Twoich nagrań wideo",
      "Regularne podsumowania i korekty planu",
      "Kontakt z trenerką na bieżąco",
    ],
    price: null,
    cta: "Chcę trenować online",
    featured: true,
    badge: "Trenuj skądkolwiek",
  },
  {
    id: "personal",
    title: "Trening personalny",
    lead: "Indywidualne treningi w kameralnym studiu w Rębiechowie — pełna uwaga trenerki tylko na Tobie.",
    points: [
      "Konsultacja i ocena startowa",
      "Nauka techniki od podstaw",
      "Plan progresji krok po kroku",
      "Bez tłumu i kolejek do sprzętu",
    ],
    price: null,
    cta: "Umów trening personalny",
  },
  {
    id: "group",
    title: "Zajęcia grupowe",
    lead: "Małe grupy, dobra energia i trenerka, która widzi każdą z Was.",
    points: [
      "Grupy do 6–8 osób",
      "Body Shape, Trening Obwodowy, Pośladki i Brzuch, WalkCore",
      "Zapisy na konkretne zajęcia",
      "Wtorki i czwartki wieczorem",
    ],
    price: null,
    cta: "Zapisz się na zajęcia",
  },
];

// Grafik zajęć grupowych — taki sam jak w panelu zapisów.
export const SCHEDULE = [
  {
    day: "Wtorek",
    slots: [
      { time: "17:50 – 18:50", name: "Body Shape", desc: "Ujędrnianie i modelowanie całego ciała" },
      { time: "19:00 – 20:00", name: "Trening Obwodowy", desc: "Stacje siłowo-kondycyjne, dużo energii" },
    ],
  },
  {
    day: "Czwartek",
    slots: [
      { time: "17:50 – 18:50", name: "Pośladki i Brzuch", desc: "Mocny dół ciała i stabilny core" },
      { time: "19:00 – 20:00", name: "WalkCore", desc: "Marsz, kondycja i wzmacnianie mięśni głębokich" },
    ],
  },
];

export const ONLINE_STEPS = [
  { title: "Zgłoszenie", text: "Zostawiasz kontakt w formularzu — oddzwaniam lub piszę, zwykle tego samego dnia." },
  { title: "Konsultacja", text: "Rozmawiamy o celu, zdrowiu, doświadczeniu, sprzęcie i ilości czasu, jaką masz." },
  { title: "Plan w aplikacji", text: "Dostajesz plan w aplikacji FitDomek na telefonie: ćwiczenia, serie, ciężary, timer przerw i wskazówki techniczne." },
  { title: "Prowadzenie", text: "Odhaczasz treningi, wpisujesz posiłki i wodę — widzę Twoje postępy i dopasowuję plan na bieżąco." },
];

export const BENEFITS = [
  { title: "Tylko dla kobiet", text: "Przestrzeń, w której czujesz się swobodnie — bez oceniania i presji." },
  { title: "Kameralnie", text: "Małe studio i małe grupy, więc trenerka naprawdę widzi Twoją technikę." },
  { title: "Na Twoich zasadach", text: "Studio w Rębiechowie albo online — wybierasz formę, która pasuje do życia." },
  { title: "Konkretny plan", text: "Nie zgadujesz, co robić. Masz rozpisany trening i jasny cel." },
];

export const FAQ = [
  {
    q: "Czy prowadzenie online jest dla początkujących?",
    a: "Tak. Plan zaczyna się od Twojego poziomu, a technikę sprawdzam na podstawie nagrań, które mi wysyłasz.",
  },
  {
    q: "Czy do treningu online potrzebuję siłowni?",
    a: "Nie. Plan układam pod sprzęt, który masz — może to być siłownia, kilka hantli w domu albo tylko masa ciała.",
  },
  {
    q: "Nigdy nie ćwiczyłam. Czy dam radę na zajęciach grupowych?",
    a: "Tak. Grupy są małe, a ćwiczenia mają wersje łatwiejsze i trudniejsze, więc każda pracuje na swoim poziomie.",
  },
  {
    q: "Gdzie jest studio?",
    a: `Astrowa 4 w Rębiechowie (gm. Żukowo), kilka minut od Gdańska.`,
  },
  {
    q: "Ile kosztuje współpraca?",
    a: "Zależy od formy i częstotliwości. Zostaw kontakt, a dobiorę opcję i podam dokładną cenę — bez zobowiązań.",
  },
];
