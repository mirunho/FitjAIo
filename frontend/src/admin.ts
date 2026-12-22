// Shared admin-token handling for panel tabs that call protected endpoints.
const TOKEN_KEY = "fitdomek_admin_token";

export function adminHeaders(): Record<string, string> {
  const t = localStorage.getItem(TOKEN_KEY);
  return t ? { "x-admin-token": t } : {};
}

export function setAdminToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

// Editable landing-page content, as served by GET /api/site.
export interface SiteSettings {
  prices: { plan: string; online: string; personal: string; group: string };
  email: string;
  instagram: string;
  facebook: string;
  hours: string;
}
