import { useEffect, useState } from "react";
import axios from "axios";
import type { SiteSettings } from "../admin";
import { SITE, OFFERS, type ServiceId } from "./site";

export interface LiveSite {
  email: string | null;
  instagram: string | null;
  facebook: string | null;
  hours: string | null;
  prices: Record<ServiceId, string | null>;
}

const fromDefaults = (): LiveSite => ({
  email: SITE.email,
  instagram: SITE.instagram,
  facebook: SITE.facebook,
  hours: SITE.hours,
  prices: Object.fromEntries(OFFERS.map((o) => [o.id, o.price])) as Record<ServiceId, string | null>,
});

// Content edited in /panel → "Strona" overrides the defaults from site.ts.
// Empty values fall back to the defaults.
export function useSiteSettings(): LiveSite {
  const [live, setLive] = useState<LiveSite>(fromDefaults);

  useEffect(() => {
    axios
      .get<SiteSettings>("/api/site")
      .then(({ data }) => {
        const d = fromDefaults();
        setLive({
          email: data.email || d.email,
          instagram: data.instagram || d.instagram,
          facebook: data.facebook || d.facebook,
          hours: data.hours || d.hours,
          prices: {
            plan: data.prices?.plan || d.prices.plan,
            online: data.prices?.online || d.prices.online,
            personal: data.prices?.personal || d.prices.personal,
            group: data.prices?.group || d.prices.group,
          },
        });
      })
      .catch(() => { /* keep defaults */ });
  }, []);

  return live;
}
