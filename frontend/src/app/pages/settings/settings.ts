import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { SteamSessionStore } from '../../stores/steam-session.store';
import { NotificationService } from '../../services/notification.service';
import { PosthogService } from '../../services/posthog.service';

/** User preferences and active Steam session management. */
@Component({
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './settings.html',
})
export class Settings {
  protected readonly session = inject(SteamSessionStore);
  protected readonly analytics = inject(PosthogService);
  private readonly notifications = inject(NotificationService);

  clearSession(): void {
    this.session.clear();
    this.notifications.success('Cleared the active Steam profile.');
  }

  setAnalyticsConsent(allowed: boolean): void {
    this.analytics.setAnalyticsConsent(allowed);
    this.notifications.success(allowed ? 'Enabled cookieless analytics.' : 'Disabled analytics.');
  }
}
