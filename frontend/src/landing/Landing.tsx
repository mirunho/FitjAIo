import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { SITE, OFFERS, SCHEDULE, ONLINE_STEPS, BENEFITS, FAQ, type ServiceId } from "./site";
import { captureAttribution, getAttribution, trackLead } from "./tracking";
import { useSiteSettings, type LiveSite } from "./useSiteSettings";
import "./landing.css";

const SERVICE_LABEL: Record<ServiceId, string> = {
  online: "Prowadzenie online",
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
        <Offers live={live} />
        <Online />
        <Benefits />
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
        <a href="#top" className="lp-logo" aria-label={SITE.name}>
          Fit<span>Domek</span>
        </a>
        <nav className="lp-nav" aria-label="Sekcje">
          <a href="#oferta">Oferta</a>
          <a href="#online">Online</a>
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

function Hero() {
  return (
    <section className="lp-hero" id="top">
      <div className="lp-wrap lp-hero-grid">
        <div>
          <p className="lp-eyebrow">{SITE.tagline} · {SITE.area}</p>
          <h1>
            Silniejsza, sprawniejsza, pewniejsza siebie.
            <em> W studiu albo online.</em>
          </h1>
          <p className="lp-hero-lead">
            Treningi personalne i zajęcia w małych grupach w kameralnym studiu w Rębiechowie — oraz
            prowadzenie online z planem rozpisanym specjalnie dla Ciebie, gdziekolwiek jesteś.
          </p>
          <div className="lp-hero-ctas">
            <button className="lp-btn" onClick={() => scrollToForm("online")}>Zacznij trenować online</button>
            <button className="lp-btn lp-btn-ghost" onClick={() => scrollToForm("personal")}>Trening w studiu</button>
          </div>
          <a className="lp-rating" href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer">
            <span className="lp-stars" aria-hidden="true">★★★★★</span>
            <strong>{SITE.googleRating}</strong> w opiniach Google
          </a>
        </div>
        <div className="lp-hero-card" aria-hidden="true">
          <div className="lp-hero-card-inner">
            <span className="lp-chip">Twój plan · tydzień 1</span>
            <ul>
              <li><b>Dzień A</b><span>Przysiad z hantlą · 3×12</span></li>
              <li><b>Dzień A</b><span>Hip thrust · 4×10</span></li>
              <li><b>Dzień B</b><span>Wiosłowanie · 3×12</span></li>
              <li><b>Dzień B</b><span>Plank · 3×40 s</span></li>
            </ul>
            <div className="lp-hero-card-foot">
              <span>✓ Technika sprawdzona</span>
              <span>Tydzień 1 / 8</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Offers({ live }: { live: LiveSite }) {
  return (
    <section className="lp-section" id="oferta">
      <div className="lp-wrap">
        <p className="lp-eyebrow">Oferta</p>
        <h2>Wybierz formę, która pasuje do Twojego życia</h2>
        <div className="lp-offers">
          {OFFERS.map((o) => (
            <article key={o.id} className={`lp-offer${o.featured ? " is-featured" : ""}`}>
              {o.badge && <span className="lp-badge">{o.badge}</span>}
              <h3>{o.title}</h3>
              <p>{o.lead}</p>
              <ul>
                {o.points.map((p) => <li key={p}>{p}</li>)}
              </ul>
              <p className="lp-price">{live.prices[o.id] ?? "Cena po krótkiej konsultacji"}</p>
              <button className={`lp-btn${o.featured ? "" : " lp-btn-ghost"}`} onClick={() => scrollToForm(o.id)}>
                {o.cta}
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Online() {
  return (
    <section className="lp-section lp-online" id="online">
      <div className="lp-wrap">
        <p className="lp-eyebrow">Prowadzenie online</p>
        <h2>Trenerka personalna, nawet jeśli nie mieszkasz obok studia</h2>
        <p className="lp-section-lead">
          Nie musisz dojeżdżać ani dopasowywać się do grafiku. Dostajesz konkretny plan i stałe wsparcie,
          a ćwiczysz wtedy, kiedy Ci pasuje — w domu, na siłowni albo na wyjeździe.
        </p>
        <ol className="lp-steps">
          {ONLINE_STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="lp-step-num">{i + 1}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
        <div className="lp-center">
          <button className="lp-btn" onClick={() => scrollToForm("online")}>Chcę plan online</button>
        </div>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section className="lp-section">
      <div className="lp-wrap">
        <p className="lp-eyebrow">Dlaczego FitDomek</p>
        <h2>Trening, który ma sens — i na który chce się wracać</h2>
        <div className="lp-benefits">
          {BENEFITS.map((b) => (
            <div key={b.title} className="lp-benefit">
              <h3>{b.title}</h3>
              <p>{b.text}</p>
            </div>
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
        <p className="lp-eyebrow">Zajęcia grupowe w studiu</p>
        <h2>Grafik zajęć</h2>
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
        <div className="lp-center">
          <button className="lp-btn lp-btn-ghost" onClick={() => scrollToForm("group")}>Zapisz się na zajęcia</button>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  return (
    <section className="lp-section" id="faq">
      <div className="lp-wrap lp-narrow">
        <p className="lp-eyebrow">Pytania</p>
        <h2>Najczęstsze pytania</h2>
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
          <p className="lp-eyebrow">Zapisy</p>
          <h2>Zrób pierwszy krok</h2>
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
      <div className="lp-wrap lp-contact-grid">
        <div>
          <p className="lp-eyebrow">Kontakt</p>
          <h2>Studio {SITE.name}</h2>
          <p className="lp-contact-line">{SITE.address}</p>
          <p className="lp-contact-line"><a href={SITE.phoneHref}>{SITE.phone}</a></p>
          {live.email && <p className="lp-contact-line"><a href={`mailto:${live.email}`}>{live.email}</a></p>}
          {live.hours && <p className="lp-contact-line lp-contact-hours">{live.hours}</p>}
          <div className="lp-hero-ctas">
            <a className="lp-btn" href={SITE.mapsUrl} target="_blank" rel="noopener noreferrer">Wyznacz trasę</a>
            <a className="lp-btn lp-btn-ghost" href={SITE.phoneHref}>Zadzwoń</a>
          </div>
        </div>
        <div className="lp-contact-card">
          <p>Online trenujemy razem z każdego miejsca w Polsce.</p>
          <p>Do studia najłatwiej dojechać z Gdańska, Żukowa, Banina i okolic lotniska.</p>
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
