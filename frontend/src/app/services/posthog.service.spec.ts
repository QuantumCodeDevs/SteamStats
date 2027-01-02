import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { PosthogService } from './posthog.service';

const posthogMock = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
}));

vi.mock('posthog-js', () => ({ default: posthogMock }));

describe('PosthogService', () => {
  const originalPosthogKey = environment.posthogKey;
  const storage = new Map<string, string>();

  beforeEach(() => {
    environment.posthogKey = 'test-project-key';
    storage.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    storage.set('ph_test-project-key_posthog', 'legacy-analytics-id');
    posthogMock.init.mockClear();
    posthogMock.capture.mockClear();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    environment.posthogKey = originalPosthogKey;
    vi.unstubAllGlobals();
  });

  it('waits for consent, uses cookieless mode, and stops capturing after opt-out', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const analytics = TestBed.inject(PosthogService);

    expect(analytics.shouldPromptForConsent()).toBe(true);
    expect(localStorage.getItem('ph_test-project-key_posthog')).toBeNull();
    expect(posthogMock.init).not.toHaveBeenCalled();
    analytics.capture('before-consent');
    expect(posthogMock.capture).not.toHaveBeenCalled();

    analytics.setAnalyticsConsent(true);
    await vi.waitFor(() => expect(posthogMock.init).toHaveBeenCalledOnce());

    expect(posthogMock.init).toHaveBeenCalledWith(
      'test-project-key',
      expect.objectContaining({
        cookieless_mode: 'always',
        disable_persistence: true,
        person_profiles: 'never',
      }),
    );

    analytics.capture('while-enabled');
    expect(posthogMock.capture).toHaveBeenCalledWith('while-enabled', undefined);

    analytics.setAnalyticsConsent(false);
    analytics.capture('after-opt-out');
    expect(posthogMock.capture).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('steamstats.analyticsConsent')).toBe('denied');
  });

  it('remembers a deferred choice without initializing analytics or prompting again', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const analytics = TestBed.inject(PosthogService);

    analytics.deferAnalyticsConsent();

    expect(analytics.shouldPromptForConsent()).toBe(false);
    expect(analytics.analyticsEnabled()).toBe(false);
    expect(posthogMock.init).not.toHaveBeenCalled();
    expect(localStorage.getItem('steamstats.analyticsConsent')).toBe('deferred');
  });
});
