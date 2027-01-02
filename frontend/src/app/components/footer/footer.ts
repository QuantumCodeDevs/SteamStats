import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './footer.html',
  host: { class: 'block w-full shrink-0 self-stretch' },
})
export class Footer {
  protected readonly licenseUrl = 'https://github.com/QuantumCodeDevs/SteamStats/blob/main/LICENSE';
  protected readonly githubUrl = 'https://github.com/QuantumCodeDevs/SteamStats';
}
