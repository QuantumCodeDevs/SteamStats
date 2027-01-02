import { Injectable, NgZone, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter, type Subscription } from 'rxjs';
import { environment } from '../../environments/environment';

type AnalyticsConsent = 'unknown' | 'granted' | 'denied' | 'deferred';

const CONSENT_STORAGE_KEY = 'steamstats.analyticsConsent';

@Injectable({ providedIn: 'root' })
export class PosthogService {
  private readonly ngZone = inject(NgZone);
  private readonly router = inject(Router);
  private readonly privacySignalDetected = this.hasPrivacySignal();
  private readonly consentSignal = signal<AnalyticsConsent>(this.readConsent());

  readonly analyticsConfigured = environment.posthogKey.length > 0;
  readonly analyticsBlockedByPrivacySignal = this.privacySignalDetected;
  readonly analyticsAvailable = this.analyticsConfigured && !this.analyticsBlockedByPrivacySignal;
  readonly analyticsConsent = this.consentSignal.asReadonly();
  readonly analyticsEnabled = computed(
    () => this.analyticsAvailable && this.consentSignal() === 'granted',
  );
  readonly shouldPromptForConsent = computed(
    () => this.analyticsAvailable && this.consentSignal() === 'unknown',
  );

  private captureEvent?: (event: string, properties?: Record<string, unknown>) => void;
  private pendingPagePath?: string;
  private posthog?: typeof import('posthog-js').default;
  private routeSubscription?: Subscription;
  private isLoadingPosthog = false;

  constructor() {
    this.clearLegacyPersistence();
    if (this.analyticsEnabled()) {
      this.enableTracking();
    }
  }

  setAnalyticsConsent(allowed: boolean): void {
    if (!this.analyticsAvailable) {
      return;
    }

    const consent: AnalyticsConsent = allowed ? 'granted' : 'denied';
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CONSENT_STORAGE_KEY, consent);
    }
    this.consentSignal.set(consent);

    if (allowed) {
      this.enableTracking();
    } else {
      this.disableTracking();
    }
  }

  deferAnalyticsConsent(): void {
    if (!this.analyticsAvailable) {
      return;
    }

    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CONSENT_STORAGE_KEY, 'deferred');
    }
    this.consentSignal.set('deferred');
    this.disableTracking();
  }

  capture(event: string, properties?: Record<string, unknown>): void {
    if (!this.analyticsEnabled()) {
      return;
    }
    this.captureEvent?.(event, properties);
  }

  private enableTracking(): void {
    this.routeSubscription ??= this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.capturePageView(event.urlAfterRedirects));

    if (this.posthog) {
      this.captureEvent = (event, properties) => {
        if (this.analyticsEnabled()) {
          this.posthog?.capture(event, properties);
        }
      };
      if (this.router.navigated) {
        this.capturePageView(this.router.url);
      }
      return;
    }

    if (this.isLoadingPosthog) {
      return;
    }

    this.isLoadingPosthog = true;
    if (this.router.navigated) {
      this.pendingPagePath = this.router.url;
    }

    this.ngZone.runOutsideAngular(() => {
      void import('posthog-js')
        .then(({ default: posthog }) => {
          if (!this.analyticsEnabled()) {
            this.pendingPagePath = undefined;
            return;
          }

          posthog.init(environment.posthogKey, {
            api_host: environment.posthogHost,
            cookieless_mode: 'always',
            person_profiles: 'never',
            autocapture: false,
            capture_pageview: false,
            capture_pageleave: false,
            disable_session_recording: true,
            disable_persistence: true,
          });
          this.posthog = posthog;
          this.captureEvent = (event, properties) => {
            if (this.analyticsEnabled()) {
              posthog.capture(event, properties);
            }
          };

          const pendingPagePath = this.pendingPagePath;
          this.pendingPagePath = undefined;
          if (pendingPagePath) {
            this.capturePageView(pendingPagePath);
          }
        })
        .catch((error: unknown) => {
          console.error('Could not initialize PostHog analytics', error);
        })
        .finally(() => {
          this.isLoadingPosthog = false;
        });
    });
  }

  private disableTracking(): void {
    this.captureEvent = undefined;
    this.pendingPagePath = undefined;
  }

  private capturePageView(url: string): void {
    if (!this.analyticsEnabled()) {
      return;
    }

    const path = new URL(url, location.origin).pathname;
    if (!this.captureEvent) {
      this.pendingPagePath = path;
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      this.captureEvent?.('$pageview', { $current_url: `${location.origin}${path}` });
    });
  }

  private readConsent(): AnalyticsConsent {
    if (typeof localStorage === 'undefined') {
      return 'unknown';
    }

    const consent = localStorage.getItem(CONSENT_STORAGE_KEY);
    return consent === 'granted' || consent === 'denied' || consent === 'deferred'
      ? consent
      : 'unknown';
  }

  private clearLegacyPersistence(): void {
    if (this.analyticsConfigured && typeof localStorage !== 'undefined') {
      localStorage.removeItem(`ph_${environment.posthogKey}_posthog`);
    }
  }

  private hasPrivacySignal(): boolean {
    if (typeof navigator === 'undefined' || typeof window === 'undefined') {
      return false;
    }

    const navigatorWithGpc = navigator as Navigator & { globalPrivacyControl?: boolean };
    const windowWithDnt = window as Window & { doNotTrack?: string };
    return (
      navigator.doNotTrack === '1' ||
      windowWithDnt.doNotTrack === '1' ||
      navigatorWithGpc.globalPrivacyControl === true
    );
  }
}
