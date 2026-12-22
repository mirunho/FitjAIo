import { useEffect, useRef, useState, type FormEvent } from "react";
import axios from "axios";
import { SITE, OFFERS, SCHEDULE, ONLINE_STEPS, BENEFITS, FAQ, type ServiceId } from "./site";
import { captureAttribution, getAttribution, trackLead } from "./tracking";
import { useSiteSettings, type LiveSite } from "./useSiteSettings";
import { Check, Star } from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/bricolage-grotesque";
import LiveWeek from "./LiveWeek";
import "./landing.css";

const SERVICE_LABEL: Record<ServiceId, string> = {
  plan: "Plan online z aplikacją",
  online: "Prowadzenie online, 3 miesiące",
  personal: "Trening personalny w studiu",
  group: "Zajęcia grupowe w studiu",
};

const GOALS = ["Redukcja / sylwetka", "Siła i jędrność", "Kondycja", "Zdrowe plecy i postawa", "Powrót po przerwie / ciąży", "Inny"];

function scrollToForm(service?: ServiceId) {
  if (service) window.dispatchEvent(new CustomEvent("fd:service", { detail: service }));
  document.getElementById("zapisy")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function Landing() {
  const live = useSiteSettings();

  useEffect(() => {
    captureAttribution();
    document.title = `${SITE.name} — trening personalny, zajęcia dla kobiet i prowadzenie online | Rębiechowo`;
  }, []);

  return (
    <div className="lp">
      <Header />
      <main>
        <Hero />
        <Online live={live} />
        <Benefits />
        <Studio live={live} />
        <Schedule />
        <Faq />
        <LeadForm />
        <Contact live={live} />
      </main>
      <Footer live={live} />
      <MobileBar />
    </div>
  );
}

function Header() {
  return (
    <header className="lp-header">
      <div className="lp-wrap lp-header-inner">
        <a href="#top" className="lp-logo" aria-label={SITE.name}>FitDomek</a>
        <nav className="lp-nav" aria-label="Sekcje">
          <a href="#online">Online</a>
          <a href="#studio">Studio</a>
          <a href="#grafik">Grafik</a>
          <a href="#kontakt">Kontakt</a>
        </nav>
        <div className="lp-header-cta">
          <a className="lp-phone" href={SITE.phoneHref}>{SITE.phone}</a>
          <button className="lp-btn lp-btn-sm" onClick={() => scrollToForm()}>Zapisz się</button>
        </div>
      </div>
    </header>
  );
}

function Phone({ src, alt, className = "", eager = false }: { src: string; alt: string; className?: string; eager?: boolean }) {
  return (
    <div className={`lp-phone-frame ${className}`}>
      <img src={src} alt={alt} width={390} height={844} loading={eager ? "eager" : "lazy"} decoding="async" />
    </div>
  );
}

function Hero() {
  return (
    <section className="lp-hero" id="top">
      <div className="lp-wrap lp-hero-grid">
        <div className="lp-hero-copy">
          <h1>Trenerka w&nbsp;Twoim telefonie. I&nbsp;w&nbsp;studiu.</h1>
          <p className="lp-hero-lead">
            Prowadzenie online w aplikacji FitDomek, treningi personalne i małe grupy
            w Rębiechowie. Tylko dla kobiet.
          </p>
          <div className="lp-hero-ctas">
            <button className="lp-btn" onClick={() => scrollToForm("online")}>Zacznij trenować online</button>
            <button className="lp-btn lp-btn-ghost" onClick={() => scrollToForm("personal")}>Trening w studiu</button>
          </div>
          <a className="lp-rating" href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer">
            <Star size={16} fill="currentColor" aria-hidden="true" />
            <strong>{SITE.googleRating}</strong> w opiniach Google
          </a>
        </div>
        <LiveWeek />
      </div>
    </section>
  );
}

const CHAPTERS = [
  { img: "/landing/app-today.jpg", title: "Plan na dziś", text: "Plan treningowy dopasowany do celu, sprzętu i grafiku. Otwierasz aplikację i wiesz, co robisz.", alt: "Ekran „Dziś” w aplikacji FitDomek" },
  { img: "/landing/app-workout.jpg", title: "Każda seria pod kontrolą", text: "Ćwiczenia, serie, ciężary i timer przerw. Odhaczasz serie, a ja widzę Twój trening.", alt: "Trening w aplikacji: serie, ciężary i timer przerwy" },
  { img: "/landing/app-food.jpg", title: "Dieta i woda", text: "Wpisujesz posiłki i wodę w kilka sekund. Białko i kalorie liczą się same.", alt: "Dziennik wody i posiłków w aplikacji" },
  { img: "/landing/app-progress.jpg", title: "Widzisz, co trenujesz", text: "Mapa mięśni pokazuje, co już wytrenowałaś w tym tygodniu i miesiącu.", alt: "Mapa trenowanych mięśni w aplikacji" },
];

function Online({ live }: { live: LiveSite }) {
  const options = OFFERS.filter((o) => o.id === "plan" || o.id === "online");
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.i))),
      { rootMargin: "-45% 0px -45% 0px" }
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section className="lp-section lp-online" id="online">
      <div className="lp-wrap">
        <div className="lp-online-head">
          <h2>Prowadzenie online</h2>
          <p className="lp-section-lead">Trenujesz w domu, na siłowni albo w podróży. Wybierasz sam plan z aplikacją albo prowadzenie z trenerką.</p>
        </div>

        <div className="lp-story">
          <div className="lp-story-phone" aria-hidden="true">
            <div className="lp-phone-frame">
              {CHAPTERS.map((c, i) => (
                <img key={c.img} src={c.img} alt="" width={390} height={844} className={i === active ? "is-on" : ""} />
              ))}
            </div>
          </div>
          <div className="lp-story-steps">
            {CHAPTERS.map((c, i) => (
              <article key={c.title} ref={(el) => { refs.current[i] = el; }} data-i={i} className={`lp-chapter${i === active ? " is-on" : ""}`}>
                <h3>{c.title}</h3>
                <p>{c.text}</p>
                <Phone src={c.img} alt={c.alt} className="lp-chapter-phone" />
              </article>
            ))}
          </div>
        </div>

        <div className="lp-plans" id="cennik">
          {options.map((o) => (
            <article key={o.id} className={`lp-plan${o.featured ? " is-featured" : ""}`}>
              <h3>{o.title}</h3>
              <Price text={live.prices[o.id] ?? o.price ?? "Cena po krótkiej konsultacji"} />
              <p className="lp-plan-lead">{o.lead}</p>
              <ul className="lp-checks">
                {o.points.map((p) => <li key={p}><Check size={18} aria-hidden="true" />{p}</li>)}
              </ul>
              {o.note && <p className="lp-plan-note">{o.note}</p>}
              <button className={`lp-btn${o.featured ? "" : " lp-btn-ghost"}`} onClick={() => scrollToForm(o.id)}>{o.cta}</button>
            </article>
          ))}
        </div>

        <h3 className="lp-steps-title">Jak zaczynamy</h3>
        <ol className="lp-steps">
          {ONLINE_STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="lp-step-num">{i + 1}</span>
              <h4>{s.title}</h4>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// "990 zł za 3 miesiące" → big amount, small rest
function Price({ text }: { text: string }) {
  const m = text.match(/^(.*?\d[\d\s]*\s?zł)\s*(.*)$/);
  return (
    <p className="lp-plan-price">
      {m ? m[1] : text}
      {m && m[2] && <span>{m[2]}</span>}
    </p>
  );
}

function Studio({ live }: { live: LiveSite }) {
  return (
    <section className="lp-section lp-studio" id="studio">
      <div className="lp-wrap">
        <h2>W studiu w Rębiechowie</h2>
        <p className="lp-section-lead">Kameralne studio tylko dla kobiet. Bez tłumu, bez kolejek do sprzętu.</p>
        <div className="lp-studio-list">
          {OFFERS.filter((o) => o.id === "personal" || o.id === "group").map((o) => (
            <article key={o.id} className="lp-studio-item">
              <div>
                <h3>{o.title}</h3>
                <p>{o.lead}</p>
              </div>
              <ul className="lp-checks">
                {o.points.map((p) => <li key={p}><Check size={18} aria-hidden="true" />{p}</li>)}
              </ul>
              <div className="lp-studio-foot">
                <p className="lp-price">{live.prices[o.id] ?? "Cena po krótkiej konsultacji"}</p>
                <button className="lp-btn lp-btn-ghost" onClick={() => scrollToForm(o.id)}>{o.cta}</button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Schedule() {
  return (
    <section className="lp-section lp-schedule" id="grafik">
      <div className="lp-wrap">
        <div className="lp-schedule-head">
          <h2>Grafik zajęć grupowych</h2>
          <button className="lp-btn lp-btn-ghost" onClick={() => scrollToForm("group")}>Zapisz się na zajęcia</button>
        </div>
        <div className="lp-days">
          {SCHEDULE.map((d) => (
            <div key={d.day} className="lp-day">
              <h3>{d.day}</h3>
              {d.slots.map((s) => (
                <div key={s.name} className="lp-slot">
                  <span className="lp-slot-time">{s.time}</span>
                  <div>
                    <strong>{s.name}</strong>
                    <p>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section className="lp-section lp-why">
      <div className="lp-wrap">
        <h2>Dlaczego FitDomek</h2>
        <dl className="lp-why-list">
          {BENEFITS.map((b) => (
            <div key={b.title}>
              <dt>{b.title}</dt>
              <dd>{b.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section className="lp-section" id="faq">
      <div className="lp-wrap lp-faq-grid">
        <h2>Pytania</h2>
        <div className="lp-faq">
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

type FormState = "idle" | "sending" | "sent";

function LeadForm() {
  const [service, setService] = useState<ServiceId>("online");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [goal, setGoal] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState(""); // honeypot
  const [state, setState] = useState<FormState>("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const onService = (e: Event) => setService((e as CustomEvent<ServiceId>).detail);
    window.addEventListener("fd:service", onService);
    return () => window.removeEventListener("fd:service", onService);
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!phone.trim() && !email.trim()) {
      setError("Podaj telefon lub e-mail, żebym mogła się odezwać.");
      return;
    }
    setState("sending");
    try {
      await axios.post("/api/leads", {
        name, phone, email, service, goal, message, consent, website,
        ...getAttribution(),
      });
      trackLead(service);
      setState("sent");
    } catch (err) {
      const msg = axios.isAxiosError(err) ? err.response?.data?.error : null;
      setError(msg || `Nie udało się wysłać. Zadzwoń: ${SITE.phone}`);
      setState("idle");
    }
  };

  return (
    <section className="lp-section lp-form-section" id="zapisy">
      <div className="lp-wrap lp-form-grid">
        <div>
          <h2>Zapisz się</h2>
          <p className="lp-section-lead">
            Zostaw kontakt — odezwę się, porozmawiamy o Twoim celu i dobierzemy formę treningu.
            Bez zobowiązań.
          </p>
          <p className="lp-form-alt">
            Wolisz zadzwonić? <a href={SITE.phoneHref}>{SITE.phone}</a>
          </p>
        </div>

        {state === "sent" ? (
          <div className="lp-form lp-form-done" role="status">
            <h3>Dziękuję, {name.split(" ")[0]}!</h3>
            <p>Zgłoszenie dotarło. Odezwę się wkrótce, żeby ustalić szczegóły.</p>
          </div>
        ) : (
          <form className="lp-form" onSubmit={submit} noValidate>
            <fieldset className="lp-services">
              <legend>Co Cię interesuje?</legend>
              {(Object.keys(SERVICE_LABEL) as ServiceId[]).map((id) => (
                <label key={id} className={service === id ? "is-active" : ""}>
                  <input type="radio" name="service" value={id} checked={service === id} onChange={() => setService(id)} />
                  {SERVICE_LABEL[id]}
                </label>
              ))}
            </fieldset>

            <label className="lp-field">
              <span>Imię *</span>
              <input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
            </label>
            <div className="lp-row">
              <label className="lp-field">
                <span>Telefon</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" />
              </label>
              <label className="lp-field">
                <span>E-mail</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              </label>
            </div>
            <label className="lp-field">
              <span>Twój główny cel</span>
              <select value={goal} onChange={(e) => setGoal(e.target.value)}>
                <option value="">— wybierz —</option>
                {GOALS.map((g) => <option key={g}>{g}</option>)}
              </select>
            </label>
            <label className="lp-field">
              <span>Coś, o czym powinnam wiedzieć? (opcjonalnie)</span>
              <textarea rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>

            <label className="lp-hp" aria-hidden="true">
              Strona www
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>

            <label className="lp-consent">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
              <span>
                Wyrażam zgodę na kontakt telefoniczny lub mailowy ze strony {SITE.name} w sprawie mojego zgłoszenia.
                Administratorem danych jest {SITE.name}, {SITE.address}. *
              </span>
            </label>

            {error && <p className="lp-error" role="alert">{error}</p>}

            <button className="lp-btn lp-btn-block" disabled={state === "sending" || !consent || !name.trim()}>
              {state === "sending" ? "Wysyłam…" : "Wyślij zgłoszenie"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function Contact({ live }: { live: LiveSite }) {
  return (
    <section className="lp-section lp-contact" id="kontakt">
      <div className="lp-wrap">
        <p className="lp-contact-big">
          <a href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer">Astrowa 4,<br />Rębiechowo</a>
        </p>
        <div className="lp-contact-grid">
          <div>
            <p className="lp-contact-line">Studio {SITE.name} · {SITE.address}</p>
            <p className="lp-contact-line"><a href={SITE.phoneHref}>{SITE.phone}</a></p>
            {live.email && <p className="lp-contact-line"><a href={`mailto:${live.email}`}>{live.email}</a></p>}
            {live.hours && <p className="lp-contact-line lp-contact-hours">{live.hours}</p>}
          </div>
          <div className="lp-contact-side">
            <p>Online trenujesz z każdego miejsca w Polsce. Do studia dojedziesz z Gdańska, Żukowa, Banina i okolic lotniska.</p>
            <div className="lp-hero-ctas">
              <a className="lp-btn" href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer">Wyznacz trasę</a>
              <a className="lp-btn lp-btn-ghost" href={SITE.phoneHref}>Zadzwoń</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer({ live }: { live: LiveSite }) {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap lp-footer-inner">
        <span>© {new Date().getFullYear()} {SITE.name} · {SITE.address}</span>
        <span className="lp-footer-links">
          {live.instagram && <a href={live.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>}
          {live.facebook && <a href={live.facebook} target="_blank" rel="noopener noreferrer">Facebook</a>}
        </span>
      </div>
    </footer>
  );
}

function MobileBar() {
  return (
    <div className="lp-mobilebar">
      <a className="lp-btn lp-btn-ghost" href={SITE.phoneHref}>Zadzwoń</a>
      <button className="lp-btn" onClick={() => scrollToForm()}>Zapisz się</button>
    </div>
  );
}
