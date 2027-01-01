interface SteamStatsRuntimeConfig {
  posthogProjectKey?: string;
  posthogHost?: string;
}

declare global {
  interface Window {
    __STEAMSTATS_CONFIG__?: SteamStatsRuntimeConfig;
  }
}

const runtimeConfig = typeof window === 'undefined' ? undefined : window.__STEAMSTATS_CONFIG__;

export const environment = {
  posthogKey: runtimeConfig?.posthogProjectKey ?? '',
  posthogHost: runtimeConfig?.posthogHost ?? 'https://us.i.posthog.com',
};
