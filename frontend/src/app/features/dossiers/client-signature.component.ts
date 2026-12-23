import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CreditLifecycleApiService } from '../../core/services/credit-lifecycle-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';

@Component({
  selector: 'c360-client-signature', standalone: true, imports: [RouterLink, ToastComponent],
  template: `
    <main class="signature-page"><section class="panel"><a class="brand" routerLink="/login">CRÉDIT 360°</a><p class="eyebrow">SIGNATURE DU CONTRAT</p><h1>Confirmer votre signature</h1>
      <p>Le code reçu par courriel confirme uniquement le contrat associé à ce challenge. Il expire après quelques minutes et ne peut être utilisé qu’une fois.</p>
      @if (!challengeId) { <p class="notice error" role="alert">Lien de signature incomplet. Utilisez le lien ou le challenge remis par votre conseiller.</p> }
      @if (error) { <p class="notice error" role="alert">{{ error }}</p> }
      @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
      @if (challengeId && !success) { <form (submit)="$event.preventDefault(); confirm()"><label>Code à 6 chiffres<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required [value]="code" (input)="code = $any($event.target).value"></label><button class="primary" type="submit" [disabled]="busy || !csrfReady || code.length !== 6">{{ busy ? 'Vérification…' : 'Confirmer la signature' }}</button></form> }
    </section></main>
  `,
  styles: [`:host{display:block;min-height:100vh;background:var(--color-background)}.signature-page{display:grid;min-height:100vh;place-items:center;padding:1rem}.panel{width:min(100%,32rem);padding:clamp(1.4rem,4vw,2rem);border:1px solid var(--color-border);border-radius:1rem;background:var(--color-surface);box-shadow:0 18px 50px #10203f14}.brand{display:inline-block;margin-bottom:1.5rem;color:var(--color-navy);font-weight:900;text-decoration:none}.eyebrow{color:var(--color-primary);font-size:.7rem;font-weight:800;letter-spacing:.1em}.panel h1{color:var(--color-navy)}.panel>p:not(.eyebrow){color:var(--color-secondary);line-height:1.6}form{display:grid;gap:1rem;margin-top:1.5rem}label{display:grid;gap:.4rem;color:var(--color-secondary);font-size:.85rem}input{min-height:2.8rem;padding:.6rem;border:1px solid var(--color-border);border-radius:.5rem;font:inherit;letter-spacing:.2em}.primary{min-height:2.8rem;border:0;border-radius:.5rem;background:var(--color-primary);color:white;font:inherit;font-weight:800;cursor:pointer}.primary:disabled{opacity:.5;cursor:not-allowed}.notice{padding:.8rem;border-radius:.5rem}.notice.error{background:var(--color-danger-light);color:var(--color-danger)}.notice.success{background:var(--color-success-light);color:var(--color-success)}`],
})
export class ClientSignatureComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(CreditLifecycleApiService);
  private readonly auth = inject(AuthService);
  challengeId = ''; code = ''; busy = false; csrfReady = false; error = ''; success = '';
  ngOnInit(): void {
    this.challengeId = this.route.snapshot.queryParamMap.get('challengeId') ?? '';
    if (!this.challengeId) return;
    this.auth.prepareCsrf().subscribe({ next: () => this.csrfReady = true, error: () => this.error = 'La protection CSRF ne peut pas être initialisée. Rechargez le lien.' });
  }
  confirm(): void {
    if (!this.challengeId || !/^[0-9]{6}$/.test(this.code)) return;
    this.busy = true; this.error = '';
    this.api.confirmClient(this.challengeId, this.code).subscribe({
      next: result => { this.busy = false; if (!result.confirmed) { this.error = `Le code n’a pas pu être validé (${result.errorCode}).`; return; } this.success = result.allSigned ? 'Votre signature est confirmée. Les trois signatures sont réunies.' : 'Votre signature est confirmée.'; },
      error: () => { this.busy = false; this.error = 'La confirmation n’a pas abouti. Vérifiez le code ou demandez un nouveau challenge.'; },
    });
  }
}
