import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'c360-demo-otp-command',
  standalone: true,
  template: `
    @if (visible && challengeId) {
      <section class="demo-command" aria-label="Commande de récupération OTP de démonstration">
        <pre><code>{{ command }}</code></pre>
        <button class="secondary" type="button" (click)="copyCommand()">
          {{ copied ? 'Commande copiée' : 'Copier la commande' }}
        </button>
      </section>
    }
  `,
  styles: [`
    .demo-command { display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap; padding: 0.55rem 0.65rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface-subtle); }
    pre { flex: 1 1 20rem; min-width: 0; margin: 0; overflow-x: auto; color: var(--text-primary); font: 0.76rem/1.45 ui-monospace, SFMono-Regular, Consolas, monospace; }
    code { white-space: pre; }
    button { min-height: 2.2rem; padding: 0.4rem 0.7rem; border: 1px solid var(--border-default); border-radius: var(--radius-sm); background: var(--bg-surface); color: var(--text-primary); font: inherit; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
    button:hover { background: var(--bg-surface-subtle); }
  `],
})
export class DemoOtpCommandComponent implements OnChanges {
  @Input({ required: true }) challengeId = '';
  @Input() authorizedInternalUser = false;

  copied = false;
  readonly developmentBuild = !environment.production;

  get visible(): boolean {
    return this.developmentBuild && this.authorizedInternalUser;
  }

  get command(): string {
    return `.\\infrastructure\\sqlserver\\Get-Credit360DemoOtp.ps1 -ChallengeId ${this.challengeId}`;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['challengeId']) this.copied = false;
  }

  async copyCommand(): Promise<void> {
    if (!this.visible || !this.challengeId || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(this.command);
      this.copied = true;
    } catch {
      this.copied = false;
    }
  }
}
