import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';
import { ConfirmDialogComponent } from '../../shared/ui/ui-dialog.component';
import { ContractRecord, CreditLifecycleApiService, OtpChallenge, SignatureStatus } from '../../core/services/credit-lifecycle-api.service';

@Component({
  selector: 'c360-dossier-contract-signatures',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, ToastComponent, ConfirmDialogComponent],
  template: `
    @if (available) {
      <section class="panel lifecycle" id="dossier-contract">
        <p class="eyebrow">CONTRAT ET SIGNATURES</p>
        <h2>Contrat de la décision acceptée</h2>
        @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
        @if (message) { <c360-toast [message]="message" tone="success" (dismiss)="message=''" /> }
        <c360-confirm-dialog [open]="revisionConfirmationOpen" title="Créer une nouvelle version ?" message="Une nouvelle version rendra les signatures de la version actuelle non applicables. Continuer ?" [busy]="busy" (cancel)="revisionConfirmationOpen=false" (confirm)="confirmGenerateContract()" />
        @if (status === 'ACCEPTE' && canGenerate) {
          <button class="primary" type="button" [disabled]="busy || loading || !contractAvailabilityVerified" (click)="generateContract()">
            {{ busy ? 'Traitement…' : (existingContract ? 'Générer une nouvelle version du contrat' : 'Générer le contrat PDF') }}
          </button>
        }
        @if (loading) { <p class="state" role="status">Chargement du contrat et des signatures…</p> }
        @if (contract) {
          <p>Version {{ contract.revision }} · empreinte SHA-256 <code>{{ contract.sha256 }}</code></p>
          @if (auth.hasPermission('UC-013')) { <button class="secondary" type="button" (click)="downloadContract()">Télécharger le PDF</button> }
        }
        @if (existingContract && !contract && auth.hasPermission('UC-013')) {
          <p>Un contrat existe. Les métadonnées des signatures ne sont pas accessibles avec vos permissions effectives.</p>
          <button class="secondary" type="button" (click)="downloadContract()">Télécharger le PDF</button>
        }
        @if (contract && auth.hasPermission('UC-013')) {
          <button class="secondary" type="button" [disabled]="busy" (click)="loadSignatures()">Actualiser les signatures</button>
          @if (signatureStatus) { <ul>@for (signer of signatureStatus.signers; track signer.signerType) { <li>{{ signer.signerType }} : {{ signer.signed ? 'Signé' : 'En attente' }}</li> }</ul> }
        }
        @if (status === 'ACCEPTE' && canIssueOtp) {
          <label>Signataire<select name="signer" [(ngModel)]="signerType"><option value="CLIENT">Client</option>@if (auth.user?.role === 'conseiller') { <option value="CONSEILLER">Conseiller</option> } @if (auth.user?.role === 'responsable') { <option value="RESPONSABLE">Responsable habilité</option> }</select></label>
          <button class="secondary" type="button" [disabled]="busy || loading" (click)="issueOtp()">Envoyer un code OTP</button>
          @if (challenge) {
            <p>Challenge {{ challenge.challengeId }} · expiration {{ challenge.expiresAt | date:'short' }}</p>
            @if (challenge.deliveryMode === 'LOCAL_OUTBOX') { <p class="notice success">Code déposé dans la boîte locale sécurisée. Récupération unique avec <code>.&#92;infrastructure&#92;sqlserver&#92;Get-Credit360DemoOtp.ps1 -ChallengeId {{ challenge.challengeId }}</code>. Le code n'est pas renvoyé par l'API.</p> }
            @if (challengeSigner === 'CLIENT') {
              @if (challenge.deliveryMode === 'EMAIL') { <p>Le client confirme depuis le lien envoyé à son adresse de contact.</p> }
              @else { <p>En mode local, transmettez au client son challenge et le code récupéré dans la boîte locale.</p> }
              <a class="secondary" [routerLink]="'/signature/client'" [queryParams]="{ challengeId: challenge.challengeId }">Ouvrir la page de signature client</a>
            } @else {
              @if (auth.hasPermission('UC-036')) { <label>Code reçu<input name="signatureOtp" inputmode="numeric" maxlength="6" [(ngModel)]="otpCode"></label><button class="primary" type="button" [disabled]="busy || otpCode.length !== 6" (click)="confirmOtp()">Confirmer la signature {{ challengeSigner }}</button> }
            }
          }
        }
        @if (!loading && !existingContract && !contract && status === 'ACCEPTE') { <p class="empty">Aucun contrat n’a encore été généré.</p> }
        @if (status === 'SIGNE' && canPutInPlace) {
          <section class="setup"><p class="eyebrow">MISE EN PLACE</p><h3>Déblocage simulé pour démonstration PFE</h3><p>Aucun ordre n’est transmis à un système bancaire.</p><button class="primary" type="button" [disabled]="busy" (click)="putInPlace()">Confirmer la mise en place simulée</button></section>
        }
      </section>
    }
  `,
  styles: [`
    :host{display:block}.panel{padding:1.1rem;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.panel label{display:grid;gap:.35rem;margin:.65rem 0;color:var(--text-secondary);font-size:.82rem}.panel input,.panel select{min-height:2.5rem;padding:.5rem .65rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit}.eyebrow{color:var(--primary-text);font-size:.65rem;font-weight:700;letter-spacing:.09em}.primary,.secondary{display:inline-flex;align-items:center;min-height:2.4rem;margin:.25rem .45rem .25rem 0;padding:.5rem .8rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font:inherit;font-weight:600;text-decoration:none;cursor:pointer}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.primary{border-color:var(--primary);background:var(--primary);color:var(--text-on-primary)}.primary:hover:not(:disabled){background:var(--primary-hover)}.primary:disabled,.secondary:disabled{opacity:.5;cursor:not-allowed}.notice{padding:.75rem;border-radius:var(--radius-sm)}.notice.error{background:var(--danger-soft);color:var(--danger)}.notice.success{background:var(--success-soft);color:var(--success)}.state,.empty{padding:.8rem;color:var(--text-muted);text-align:center}.panel code{overflow-wrap:anywhere}
  `],
})
export class DossierContractSignaturesComponent implements OnChanges {
  @Input({ required: true }) reference = '';
  @Input({ required: true }) status = '';
  @Output() readonly statusChanged = new EventEmitter<string>();
  @Output() readonly refreshRequested = new EventEmitter<void>();
  readonly auth = inject(AuthService);
  private readonly api = inject(CreditLifecycleApiService);
  contract: ContractRecord | null = null;
  existingContract = false;
  contractAvailabilityVerified = false;
  signatureStatus: SignatureStatus | null = null;
  challenge: OtpChallenge | null = null;
  challengeSigner = '';
  signerType = 'CLIENT';
  otpCode = '';
  busy = false;
  loading = false;
  error = '';
  message = '';
  revisionConfirmationOpen = false;
  private idempotencyKey = crypto.randomUUID();

  get available(): boolean {
    return ['ACCEPTE', 'SIGNE', 'MIS_EN_PLACE'].includes(this.status)
      && (this.auth.hasPermission('UC-013') || this.auth.hasPermission('UC-034') || this.auth.hasPermission('UC-035') || this.auth.hasPermission('UC-036') || this.auth.hasPermission('UC-037'));
  }
  get canGenerate(): boolean { return this.auth.user?.role === 'conseiller' && this.auth.hasPermission('UC-034'); }
  get canIssueOtp(): boolean { return ['conseiller', 'responsable'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-035'); }
  get canConfirmStaffSignature(): boolean { return ['conseiller', 'responsable'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-036'); }
  get canPutInPlace(): boolean { return ['responsable', 'administrateur'].includes(this.auth.user?.role ?? '') && this.auth.hasPermission('UC-037'); }

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['reference'] || changes['status']) && this.available) {
      this.contract = null;
      this.signatureStatus = null;
      this.existingContract = false;
      this.contractAvailabilityVerified = false;
      if (this.auth.hasPermission('UC-013')) this.loadSignatures(true);
      else if (this.status === 'ACCEPTE' && this.canGenerate) this.detectExistingContract();
    }
  }

  generateContract(): void {
    if (this.status !== 'ACCEPTE' || !this.canGenerate || !this.contractAvailabilityVerified) return;
    if (this.existingContract) { this.revisionConfirmationOpen = true; return; }
    this.createContract();
  }

  confirmGenerateContract(): void {
    if (!this.revisionConfirmationOpen || !this.existingContract || this.busy || this.status !== 'ACCEPTE' || !this.canGenerate || !this.contractAvailabilityVerified) return;
    this.revisionConfirmationOpen = false;
    this.createContract();
  }

  private createContract(): void {
    this.busy = true; this.error = ''; this.message = '';
    this.api.contract(this.reference).subscribe({
      next: result => { this.contract = result; this.existingContract = true; this.contractAvailabilityVerified = true; this.signatureStatus = null; this.busy = false; this.message = `Contrat version ${result.revision} généré.`; if (this.auth.hasPermission('UC-036')) this.loadSignatures(); },
      error: error => { this.busy = false; this.error = this.apiMessage(error, 'Le contrat n’a pas pu être généré.'); },
    });
  }

  downloadContract(): void {
    this.api.downloadContract(this.reference).subscribe({
      next: blob => { const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${this.reference}-contrat.pdf`; anchor.click(); URL.revokeObjectURL(url); },
      error: error => { this.error = this.apiMessage(error, 'Le contrat PDF n’est pas disponible.'); },
    });
  }

  loadSignatures(initial = false): void {
    this.loading = true; this.error = '';
    this.api.signatures(this.reference).subscribe({
      next: value => { this.existingContract = true; this.contractAvailabilityVerified = true; this.signatureStatus = value; this.contract = { documentId: value.contractDocumentId, revision: value.contractRevision, sha256: value.contractSha256, generatedAt: '' }; this.loading = false; },
      error: error => {
        this.loading = false;
        if (initial && this.status === 'ACCEPTE' && error instanceof HttpErrorResponse && error.status === 404) { this.existingContract = false; this.contractAvailabilityVerified = true; this.contract = null; this.signatureStatus = null; return; }
        this.error = this.apiMessage(error, 'Les signatures n’ont pas pu être chargées.');
      },
    });
  }

  private detectExistingContract(): void {
    this.loading = true; this.error = '';
    this.api.downloadContract(this.reference).subscribe({
      next: () => { this.existingContract = true; this.contractAvailabilityVerified = true; this.loading = false; },
      error: error => {
        this.loading = false;
        if (error instanceof HttpErrorResponse && error.status === 404) { this.existingContract = false; this.contractAvailabilityVerified = true; return; }
        this.error = this.apiMessage(error, 'La présence du contrat n’a pas pu être vérifiée.');
      },
    });
  }

  issueOtp(): void {
    if (this.status !== 'ACCEPTE' || !this.canIssueOtp) return;
    this.busy = true; this.error = ''; this.message = '';
    this.api.issueOtp(this.reference, this.signerType).subscribe({
      next: value => { this.challenge = value; this.challengeSigner = this.signerType; this.otpCode = ''; this.busy = false; this.message = 'Le challenge a été créé. Le code n’est jamais enregistré en clair.'; },
      error: error => { this.busy = false; this.error = this.apiMessage(error, 'Le code OTP n’a pas pu être envoyé.'); },
    });
  }

  confirmOtp(): void {
    if (!this.challenge || this.challengeSigner === 'CLIENT' || !this.canConfirmStaffSignature) return;
    this.busy = true; this.error = ''; this.message = '';
    this.api.confirmStaff(this.challenge.challengeId, this.otpCode).subscribe({
      next: result => { this.busy = false; if (!result.confirmed) { this.error = `Signature refusée : ${result.errorCode}.`; return; } this.challenge = null; this.otpCode = ''; this.message = result.allSigned ? 'Les trois signatures sont confirmées.' : 'Signature confirmée.'; this.loadSignatures(); this.refreshRequested.emit(); },
      error: error => { this.busy = false; this.error = this.apiMessage(error, 'La signature n’a pas pu être confirmée.'); },
    });
  }

  putInPlace(): void {
    if (!this.canPutInPlace || this.status !== 'SIGNE') return;
    this.busy = true; this.error = ''; this.message = '';
    this.api.putInPlace(this.reference, this.idempotencyKey).subscribe({
      next: result => { this.busy = false; this.idempotencyKey = crypto.randomUUID(); this.status = 'MIS_EN_PLACE'; this.statusChanged.emit(this.status); this.message = `Crédit ${result.reference} mis en place en mode simulation.`; },
      error: error => { this.busy = false; this.error = this.apiMessage(error, 'La mise en place simulée a échoué.'); },
    });
  }

  private apiMessage(error: unknown, fallback: string): string {
    return error instanceof HttpErrorResponse && typeof error.error?.message === 'string' ? error.error.message : fallback;
  }
}
