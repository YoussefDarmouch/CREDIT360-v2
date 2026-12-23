import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { PostDisbursementApiService, InsuranceRate } from '../../core/services/post-disbursement-api.service';
import { ConfirmDialogComponent, ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';

@Component({
  selector: 'c360-insurance-rates-page',
  standalone: true,
  imports: [FormsModule, ModalFormComponent, ToastComponent, ConfirmDialogComponent],
  template: `
    <section class="heading">
      <p class="eyebrow">PARAMÉTRAGE DÉMONSTRATION</p>
      <h1>Taux des assurances</h1>
      <p>Aucun taux n’est préchargé. Les taux sont exprimés en pourcentage annuel. Un taux déjà utilisé dans une assurance ne peut pas être supprimé physiquement; l’écran proposera alors de le désactiver en conservant son historique.</p>
    </section>
    <c360-confirm-dialog [open]="confirmationOpen" [title]="confirmationTitle" [message]="confirmationMessage" [busy]="saving" confirmLabel="Confirmer" (confirm)="confirmAction()" (cancel)="cancelConfirmation()" />
    <p class="formula">Prime mensuelle = capital assuré × taux annuel (%) / 1200</p>

    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (message) { <c360-toast [message]="message" tone="success" (dismiss)="message=''" /> }

    <button type="button" (click)="openCreate()">Ajouter un taux</button>
    @if (formOpen) { <c360-modal-form [open]="formOpen" [title]="editing ? 'Modifier un taux' : 'Ajouter un taux'" eyebrow="Taux assurance" [busy]="saving" (dismiss)="cancelEdit()"><form modal-body id="insurance-rate-form" class="form" (ngSubmit)="save()">
        <label>Code du taux
          <input name="type" [(ngModel)]="type" required maxlength="50" pattern="[A-Za-z0-9_-]{2,50}"
            [readonly]="!!editing" placeholder="DECES">
        </label>
        <label>Libellé
          <input name="name" [(ngModel)]="name" required maxlength="120" placeholder="Assurance décès">
        </label>
        <label>Taux annuel (%)
          <input name="rate" type="number" [(ngModel)]="rate" required min="0" max="999.999999" step="0.000001">
        </label>
      </form><div modal-actions><button class="secondary" type="button" [disabled]="saving" (click)="cancelEdit()">Annuler</button><button type="submit" form="insurance-rate-form" [disabled]="saving">Enregistrer</button></div></c360-modal-form> }

    <section class="panel">
      <h2>Catalogue configuré</h2>
      @if (loading) { <p role="status">Chargement…</p> }
      @else if (rates.length === 0) { <p class="empty">Aucun type d’assurance configuré.</p> }
      @else {
        @for (item of rates; track item.insuranceType) {
          <article class="row">
            <div>
              <strong>{{ item.displayName }} · {{ item.insuranceType }}</strong>
              <p>{{ item.annualPremiumRate }} % annuel · {{ item.active ? 'Actif' : 'Désactivé' }}</p>
            </div>
            <div class="actions">
              <button class="secondary" type="button" [disabled]="saving" (click)="edit(item)">Modifier</button>
              @if (item.active) {
                <button class="warning" type="button" [disabled]="saving" (click)="setActive(item, false)">Désactiver</button>
              } @else {
                <button type="button" [disabled]="saving" (click)="setActive(item, true)">Réactiver</button>
              }
              <button class="danger" type="button" title="Suppression physique si le taux n’a jamais été utilisé; sinon proposition de désactivation" [disabled]="saving" (click)="remove(item)">Supprimer</button>
            </div>
          </article>
        }
      }
    </section>
  `,
  styles: [`
    :host{display:block}.heading h1{color:var(--text-primary);margin:.2rem 0}.heading p:last-child,.row p,.empty{color:var(--text-secondary)}
    .eyebrow{color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}.formula{background:var(--info-soft);color:var(--info);padding:.8rem;border-radius:var(--radius-sm)}
    .panel{background:var(--bg-surface);border:1px solid var(--border-default);border-radius:var(--radius-lg);padding:1rem;margin:1rem 0}.panel h2{font-size:1rem;color:var(--text-primary)}
    .form{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.8rem;align-items:end}.form label{display:grid;gap:.3rem;color:var(--text-secondary);font-size:.8rem}
    .form input{padding:.55rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary)}.form input[readonly]{background:var(--bg-surface-subtle)}
    .form-actions,.actions{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}.row{display:flex;justify-content:space-between;align-items:center;gap:1rem;border-top:1px solid var(--border-default);padding:.7rem 0}.row p{margin:.2rem 0}
    button{border:1px solid transparent;border-radius:var(--radius-sm);background:var(--primary);color:var(--text-on-primary);padding:.6rem .85rem;font-weight:600;cursor:pointer}button:hover:not(:disabled){background:var(--primary-hover)}button:disabled{opacity:.55;cursor:wait}
    button.secondary{border-color:var(--border-default);background:var(--bg-surface);color:var(--text-primary)}button.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}button.warning{background:var(--accent-orange);color:#fff}button.danger{background:var(--danger);color:#fff}
    .notice{padding:.7rem;border-radius:var(--radius-sm)}.error{background:var(--danger-soft);color:var(--danger)}.success{background:var(--success-soft);color:var(--success)}
    @media(max-width:700px){.row{align-items:flex-start;flex-direction:column}.actions{width:100%}}
  `],
})
export class InsuranceRatesPageComponent implements OnInit {
  private readonly api = inject(PostDisbursementApiService);
  rates: InsuranceRate[] = [];
  loading = true;
  saving = false;
  error = '';
  message = '';
  type = '';
  name = '';
  rate: number | null = null;
  editing?: InsuranceRate;
  formOpen = false;
  confirmationOpen = false;
  confirmationTitle = '';
  confirmationMessage = '';
  private pendingConfirmation: (() => void) | null = null;

  ngOnInit(): void { this.load(); }

  openCreate(): void { this.clearNotices(); this.resetForm(); this.formOpen = true; }

  load(): void {
    this.loading = true;
    this.api.insuranceRates().subscribe({
      next: values => { this.rates = values; this.loading = false; },
      error: error => { this.loading = false; this.fail(error); },
    });
  }

  edit(value: InsuranceRate): void {
    this.clearNotices();
    this.editing = value;
    this.type = value.insuranceType;
    this.name = value.displayName;
    this.rate = value.annualPremiumRate;
    this.formOpen = true;
  }

  cancelEdit(): void { this.resetForm(); }

  save(): void {
    this.clearNotices();
    if (!/^[A-Za-z0-9_-]{2,50}$/.test(this.type.trim()) || !this.name.trim() || this.name.trim().length > 120
      || this.rate === null || !Number.isFinite(Number(this.rate)) || Number(this.rate) < 0 || Number(this.rate) > 999.999999) {
      this.error = 'Vérifiez le code, le libellé et le taux annuel (0 à 999,999999 %).';
      return;
    }
    this.saving = true;
    const active = this.editing?.active ?? true;
    this.api.saveInsuranceRate(this.type.trim(), {
      displayName: this.name.trim(), annualPremiumRate: Number(this.rate), active,
    }, this.editing?.version).subscribe({
      next: () => { this.saving = false; this.message = this.editing ? 'Modifications enregistrées et historisées.' : 'Taux ajouté et historisé.'; this.resetForm(); this.load(); },
      error: error => { this.saving = false; this.fail(error); },
    });
  }

  setActive(value: InsuranceRate, active: boolean): void {
    const action = active ? 'réactiver' : 'désactiver';
    this.askConfirmation('Confirmer le changement', `Confirmer : ${action} le taux « ${value.displayName} » ? Cette opération sera historisée.`, () => this.changeActive(value, active));
  }

  private changeActive(value: InsuranceRate, active: boolean, afterBlockedDelete = false): void {
    this.saving = true;
    this.clearNotices();
    this.api.saveInsuranceRate(value.insuranceType, {
      displayName: value.displayName,
      annualPremiumRate: value.annualPremiumRate,
      active,
    }, value.version).subscribe({
      next: () => {
        this.saving = false;
        this.message = afterBlockedDelete
          ? 'Suppression physique impossible : le taux est utilisé par une assurance. Il a été désactivé et son historique a été conservé.'
          : active ? 'Taux réactivé et historisé.' : 'Taux désactivé et historisé.';
        this.load();
      },
      error: error => { this.saving = false; this.fail(error); },
    });
  }

  remove(value: InsuranceRate): void {
    this.askConfirmation('Supprimer le taux', `Supprimer définitivement le taux « ${value.displayName} » s’il n’a jamais été utilisé dans une assurance ? Son historique de configuration sera conservé.`, () => this.removeConfirmed(value));
  }

  private removeConfirmed(value: InsuranceRate): void {
    this.saving = true;
    this.clearNotices();
    this.api.deleteInsuranceRate(value.insuranceType, value.version).subscribe({
      next: result => {
        this.saving = false;
        if (result.deleted) { this.message = result.message; this.load(); return; }
        if (result.deactivationSuggested) {
          this.askConfirmation('Désactiver le taux', `${result.message} Désactiver le taux à la place ?`, () => this.changeActive(value, false, true));
          return;
        }
        this.message = 'Aucune modification effectuée.';
      },
      error: error => { this.saving = false; this.fail(error); },
    });
  }

  private resetForm(): void { this.formOpen = false; this.editing = undefined; this.type = ''; this.name = ''; this.rate = null; }
  private askConfirmation(title: string, message: string, action: () => void): void { this.confirmationTitle = title; this.confirmationMessage = message; this.pendingConfirmation = action; this.confirmationOpen = true; }
  confirmAction(): void { const action = this.pendingConfirmation; this.cancelConfirmation(); action?.(); }
  cancelConfirmation(): void { this.confirmationOpen = false; this.pendingConfirmation = null; }
  private clearNotices(): void { this.error = ''; this.message = ''; }
  private fail(error: unknown): void {
    this.error = error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
      ? error.error.message : 'Le catalogue des taux est indisponible. Réessayez.';
  }
}
