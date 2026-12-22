import type { AxiosInstance } from "axios";

// The panel signs in with a session cookie (see AuthGate). When any call answers
// 401 the session has ended, and the gate shows the login screen again.
export const LOGGED_OUT_EVENT = "fd:logged-out";

export function watch401(instance: AxiosInstance) {
  instance.interceptors.response.use(undefined, (err) => {
    if (err?.response?.status === 401) window.dispatchEvent(new Event(LOGGED_OUT_EVENT));
    return Promise.reject(err);
  });
}

// Editable landing-page content, as served by GET /api/site.
export interface SiteSettings {
  prices: { plan: string; online: string; personal: string; group: string };
  email: string;
  instagram: string;
  facebook: string;
  hours: string;
}
