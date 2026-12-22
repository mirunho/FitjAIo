// Atrybucja ruchu z reklam: zapamiętujemy UTM-y i identyfikator kliknięcia
// z pierwszego wejścia w tej sesji, żeby dołączyć je do zgłoszenia.

const KEY = "fitdomek_attribution";
const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const CLICK_IDS = ["gclid", "fbclid", "wbraid", "gbraid", "ttclid"] as const;

export type Attribution = Partial<Record<(typeof UTM)[number] | "click_id" | "landing_path", string>>;

export function captureAttribution(): void {
  try {
    if (sessionStorage.getItem(KEY)) return;
    const params = new URLSearchParams(window.location.search);
    const data: Attribution = { landing_path: window.location.pathname + window.location.search };
    for (const k of UTM) {
      const v = params.get(k);
      if (v) data[k] = v;
    }
    for (const k of CLICK_IDS) {
      const v = params.get(k);
      if (v) { data.click_id = `${k}:${v}`; break; }
    }
    sessionStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage disabled — attribution is best-effort */
  }
}

export function getAttribution(): Attribution {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  }
}

// Zdarzenie konwersji — zadziała automatycznie po dodaniu Google Tag Managera / gtag / Meta Pixela.
export function trackLead(service: string): void {
  window.dataLayer?.push({ event: "generate_lead", service });
  window.gtag?.("event", "generate_lead", { service });
  window.fbq?.("track", "Lead", { content_category: service });
}
