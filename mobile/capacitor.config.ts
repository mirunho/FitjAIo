import type { CapacitorConfig } from "@capacitor/cli";

// Store app for FitDomek clients. The web code is the client app from ../frontend,
// built with `npm run build:mobile` (see frontend/.env.mobile for the server address).
const config: CapacitorConfig = {
  appId: "pl.fitdomek.app",
  appName: "FitDomek",
  webDir: "../frontend/dist-mobile",
  backgroundColor: "#f6f2ee",
  ios: { contentInset: "never" },
  plugins: {
    SplashScreen: { launchShowDuration: 600, backgroundColor: "#f6f2ee", showSpinner: false },
    StatusBar: { style: "LIGHT", overlaysWebView: true },
  },
};

export default config;
