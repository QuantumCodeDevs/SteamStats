import { Injectable, NgZone, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class PosthogService {
  private readonly ngZone = inject(NgZone);
  private readonly router = inject(Router);
  private captureEvent?: (event: string, properties?: Record<string, unknown>) => void;
  private pendingPagePath?: string;

  constructor() {
    this.initPostHog();
  }

  private initPostHog(): void {
    if (!environment.posthogKey || this.hasPrivacySignal()) {
      return;
    }

    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => this.capturePageView(event.urlAfterRedirects));

    this.ngZone.runOutsideAngular(() => {
      void import('posthog-js')
        .then(({ default: posthog }) => {
          posthog.init(environment.posthogKey, {
            api_host: environment.posthogHost,
            person_profiles: 'identified_only',
            autocapture: false,
            capture_pageview: false,
            capture_pageleave: false,
            disable_session_recording: true,
            persistence: 'localStorage',
          });
          this.captureEvent = (event, properties) => posthog.capture(event, properties);
          const pendingPagePath = this.pendingPagePath;
          this.pendingPagePath = undefined;
          if (pendingPagePath) {
            this.capturePageView(pendingPagePath);
          }
        })
        .catch((error: unknown) => {
          console.error('Could not initialize PostHog analytics', error);
        });
    });
  }

  capture(event: string, properties?: Record<string, unknown>): void {
    this.captureEvent?.(event, properties);
  }

  private capturePageView(url: string): void {
    const path = new URL(url, location.origin).pathname;

    if (!this.captureEvent) {
      this.pendingPagePath = path;
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      this.captureEvent?.('$pageview', { $current_url: `${location.origin}${path}` });
    });
  }

  private hasPrivacySignal(): boolean {
    const navigatorWithGpc = navigator as Navigator & { globalPrivacyControl?: boolean };
    const windowWithDnt = window as Window & { doNotTrack?: string };
    return (
      navigator.doNotTrack === '1' ||
      windowWithDnt.doNotTrack === '1' ||
      navigatorWithGpc.globalPrivacyControl === true
    );
  }
}
