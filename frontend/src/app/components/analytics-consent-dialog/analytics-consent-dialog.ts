import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { RouterLink } from '@angular/router';
import { PosthogService } from '../../services/posthog.service';

@Component({
  selector: 'app-analytics-consent-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatDialogModule, RouterLink],
  templateUrl: './analytics-consent-dialog.html',
})
export class AnalyticsConsentDialog {
  private readonly analytics = inject(PosthogService);
  private readonly dialogRef = inject(MatDialogRef<AnalyticsConsentDialog>);

  allowAnalytics(): void {
    this.analytics.setAnalyticsConsent(true);
    this.dialogRef.close();
  }

  declineAnalytics(): void {
    this.analytics.setAnalyticsConsent(false);
    this.dialogRef.close();
  }

  deferConsent(): void {
    this.analytics.deferAnalyticsConsent();
    this.dialogRef.close();
  }
}
