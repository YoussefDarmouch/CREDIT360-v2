import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, finalize, map, of, Subject, Subscription, switchMap } from 'rxjs';
import { AdminApiService, CreditProduct, RequiredDocument } from '../../core/services/admin-api.service';
import { ModalFormComponent } from '../../shared/ui/ui-dialog.component';
import { ToastComponent } from '../../shared/ui/ui-primitives.component';

@Component({
  selector: 'c360-credit-catalog-page',
  standalone: true,
  imports: [ReactiveFormsModule, ModalFormComponent, ToastComponent],
  template: `
    <header class="heading"><p class="eyebrow">ADMINISTRATION · RÉFÉRENTIEL</p>
      <h1>{{ section === 'products' ? 'Types de crédits' : 'Pièces requises' }}</h1>
      <p>{{ section === 'products' ? 'Consultez et versionnez les conditions des produits existants.' : 'Configurez les exigences documentaires applicables aux nouveaux dossiers.' }}</p>
    </header>
    @if (error) { <div class="notice error" role="alert">{{ error }}</div> }
    @if (success) { <c360-toast [message]="success" tone="success" (dismiss)="success=''" /> }
    @if (loading) { <p class="state" role="status">Chargement des données…</p> }
    @if (!loading && section === 'products') {
      <section class="panel">
        <form class="filters" (submit)="$event.preventDefault(); loadProducts()"><input aria-label="Recherche produit" placeholder="Code ou libellé" [value]="query" (input)="onQueryInput($any($event.target).value)"/><select aria-label="Famille" [value]="family" (change)="family = $any($event.target).value; loadProducts()"><option value="">Toutes les familles</option>@for (item of families; track item) { <option [value]="item">{{ item }}</option> }</select><select aria-label="État du produit" [value]="activeFilter" (change)="activeFilter = $any($event.target).value; loadProducts()"><option value="">Tous les états</option><option value="true">Actif</option><option value="false">Inactif</option></select><button type="button" class="secondary" (click)="resetFilters()">Réinitialiser</button></form>
        @if (products.length) { <div class="table-wrap"><table><thead><tr><th>Code · produit</th><th>Famille</th><th>Taux annuel</th><th>Montants MAD</th><th>Durée en mois</th><th>État</th><th>Version</th><th></th></tr></thead><tbody>@for (product of products; track product.code) { <tr><td><strong>{{ product.code }}</strong><small>{{ product.label }}</small></td><td>{{ product.familyCode }}</td><td>{{ product.annualRate }} %</td><td>{{ product.minAmount }} – {{ product.maxAmount }}</td><td>{{ product.minDurationMonths }} – {{ product.maxDurationMonths }}</td><td>{{ product.active ? 'Actif' : 'Inactif' }}</td><td>{{ product.version }}</td><td><button class="link" (click)="selectProduct(product)">Consulter / modifier</button></td></tr> }</tbody></table></div> }
        @else { <p class="state">Aucun type de crédit ne correspond aux filtres. Aucun produit n’est créé automatiquement.</p> }
      </section>
      @if (selectedProduct) { <c360-modal-form [open]="true" [title]="selectedProduct.label + ' · version ' + selectedProduct.version" eyebrow="Type de crédit" [busy]="saving" (dismiss)="selectedProduct=null"><form modal-body class="edit" [formGroup]="productForm" (ngSubmit)="saveProduct()"><div class="grid">
        <label>Code<input [value]="selectedProduct.code" disabled /></label><label>Libellé<input formControlName="label" maxlength="150" /></label><label>Famille<select formControlName="familyCode">@for (item of families; track item) { <option [value]="item">{{ item }}</option> }</select></label><label>Taux annuel (%)<input type="number" min="0" step="0.000001" formControlName="annualRate" /></label><label>Montant minimum (MAD)<input type="number" min="0" step="0.01" formControlName="minAmount" /></label><label>Montant maximum (MAD)<input type="number" min="0" step="0.01" formControlName="maxAmount" /></label><label>Durée minimum (mois)<input type="number" min="1" step="1" formControlName="minDurationMonths" /></label><label>Durée maximum (mois)<input type="number" min="1" step="1" formControlName="maxDurationMonths" /></label><label class="check"><input type="checkbox" formControlName="active"/> Produit actif</label>
      </div><div class="actions"><button class="primary" [disabled]="productForm.invalid || saving">{{ saving ? 'Enregistrement…' : 'Enregistrer une nouvelle version' }}</button><button class="secondary" type="button" (click)="selectedProduct = null">Fermer</button></div></form></c360-modal-form> }
    }
    @if (!loading && section === 'documents') {
      <section class="panel"><div class="toolbar"><h2>Exigences documentaires</h2><label>Type de crédit<select [value]="selectedCode" (change)="selectCode($any($event.target).value)"><option value="">Sélectionner un type</option>@for (product of products; track product.code) { <option [value]="product.code">{{ product.label }} · {{ product.code }}</option> }</select></label>@if(selectedCode){<button type="button" class="primary" (click)="newDocument()">Ajouter une pièce</button>}</div>
        @if (!products.length) { <p class="state">Aucun type de crédit n’est configuré.</p> }
        @else if (selectedCode && documents.length) { <div class="table-wrap"><table><thead><tr><th>Ordre</th><th>Libellé</th><th>Caractère</th><th>État</th><th>Version</th><th></th></tr></thead><tbody>@for (document of documents; track document.id) { <tr><td>{{ document.displayOrder }}</td><td>{{ document.label }}</td><td>{{ document.required ? 'Obligatoire' : 'Facultative' }}</td><td>{{ document.active ? 'Active' : 'Désactivée' }}</td><td>{{ document.version }}</td><td><button class="link" (click)="editDocument(document)">Modifier</button></td></tr> }</tbody></table></div> }
        @else if (selectedCode) { <p class="state">Aucune pièce requise n’est configurée pour ce type de crédit.</p> }
        @if (selectedCode && documentFormOpen) { <c360-modal-form [open]="documentFormOpen" [title]="documentForm.controls.id.value ? 'Modifier la pièce' : 'Ajouter une pièce requise'" eyebrow="Exigences documentaires" [busy]="saving" (dismiss)="documentFormOpen=false"><form modal-body class="edit" [formGroup]="documentForm" (ngSubmit)="saveDocument()"><div class="grid"><label>Libellé<input formControlName="label" maxlength="200" /></label><label>Ordre d’affichage<input type="number" min="0" step="1" formControlName="displayOrder" /></label><label class="check"><input type="checkbox" formControlName="required"/> Pièce obligatoire</label><label class="check"><input type="checkbox" formControlName="active"/> Exigence active</label></div><p class="hint">Les changements s’appliquent au référentiel courant. Les libellés et obligations déjà copiés dans les dossiers restent inchangés. Une exigence est désactivée, jamais supprimée.</p><div class="actions"><button class="primary" [disabled]="documentForm.invalid || saving">{{ saving ? 'Enregistrement…' : 'Enregistrer' }}</button><button class="secondary" type="button" (click)="documentFormOpen=false">Annuler</button></div></form></c360-modal-form> }
      </section>
    }
  `,
  styles: [`
    :host{display:block}.heading{margin-bottom:1.4rem}.heading h1{margin:.3rem 0;color:var(--text-primary);font-size:clamp(1.5rem,3vw,2rem)}.heading p:last-child{color:var(--text-secondary)}.eyebrow{color:var(--primary-text);font-size:.72rem;font-weight:700;letter-spacing:.1em}.panel{margin:0 0 1rem;padding:clamp(1rem,2vw,1.5rem);border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.panel h2{margin:0 0 1rem;color:var(--text-primary)}.filters,.toolbar,.actions{display:flex;align-items:center;gap:.6rem;flex-wrap:wrap}.filters{margin-bottom:1rem}.filters input,.filters select,.toolbar select,.grid input{height:2.5rem;padding:0 .7rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary)}.filters input{flex:1;min-width:12rem}.toolbar{justify-content:space-between;margin-bottom:1rem}.toolbar label{display:flex;align-items:center;gap:.5rem;color:var(--text-secondary)}.table-wrap{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;font-size:.85rem}th,td{padding:.75rem;border-bottom:1px solid var(--border-default);white-space:nowrap}th{color:var(--text-secondary);font-size:.7rem;text-transform:uppercase}td small{display:block;color:var(--text-muted);margin-top:.2rem}.link{border:0;background:none;color:var(--primary-text);cursor:pointer;font-weight:600}.primary,.secondary{padding:.6rem .9rem;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-surface);color:var(--text-primary);font-weight:600;cursor:pointer}.secondary:hover:not(:disabled){border-color:var(--border-strong);background:var(--bg-surface-subtle)}.primary{background:var(--primary);border-color:var(--primary);color:var(--text-on-primary)}.primary:hover:not(:disabled){background:var(--primary-hover);border-color:var(--primary-hover)}.primary:disabled{opacity:.55;cursor:wait}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.8rem}.grid label{display:grid;gap:.35rem;color:var(--text-secondary);font-size:.82rem;font-weight:600}.grid .check{display:flex;align-items:center}.edit{margin-top:1.4rem;padding:1rem;border:1px solid var(--border-default);border-radius:var(--radius-md);background:var(--bg-surface-subtle)}.edit h3{margin-top:0;color:var(--text-primary)}.actions{margin-top:1rem}.hint,.state{padding:1.3rem;text-align:center;color:var(--text-muted)}.hint{padding:.7rem 0;text-align:left;font-size:.82rem}.notice{margin-bottom:1rem;padding:.8rem 1rem;border-radius:var(--radius-sm)}.notice.error{background:var(--danger-soft);color:var(--danger)}.notice.success{background:var(--success-soft);color:var(--success)}@media(max-width:620px){.toolbar{align-items:flex-start;flex-direction:column}.toolbar label{align-items:flex-start;flex-direction:column;width:100%}.toolbar select{width:100%}.filters>*{width:100%}}
  `],
})
export class CreditCatalogPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(AdminApiService);
  private readonly builder = inject(FormBuilder).nonNullable;
  private readonly searchInput$ = new Subject<string>();
  private productsSub?: Subscription;
  readonly families = ['IMMOBILIER', 'CONSOMMATION', 'AUTO', 'PROFESSIONNEL'];
  section = 'products';
  products: CreditProduct[] = [];
  documents: RequiredDocument[] = [];
  selectedProduct: CreditProduct | null = null;
  selectedCode = '';
  documentFormOpen = false;
  query = '';
  family = '';
  activeFilter = '';
  loading = false;
  saving = false;
  error = '';
  success = '';
  readonly productForm = this.builder.group({
    label: ['', [Validators.required, Validators.maxLength(150)]], familyCode: ['', [Validators.required, Validators.maxLength(40)]],
    annualRate: ['', [Validators.required, Validators.min(0), Validators.max(999.999999)]],
    minAmount: ['', [Validators.required, Validators.min(0)]], maxAmount: ['', [Validators.required, Validators.min(0)]],
    minDurationMonths: [1, [Validators.required, Validators.min(1)]], maxDurationMonths: [1, [Validators.required, Validators.min(1)]],
    active: [true], expectedVersion: [1],
  });
  readonly documentForm = this.builder.group({ id: this.builder.control<number | null>(null), label: ['', [Validators.required, Validators.maxLength(200)]], required: [true], displayOrder: [0, [Validators.required, Validators.min(0)]], active: [true], expectedVersion: this.builder.control<number | null>(null) });

  ngOnInit(): void {
    this.searchInput$.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.loadProducts());
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(data => {
      this.section = String(data['catalogSection'] ?? 'products');
      this.loadProducts();
    });
  }

  onQueryInput(value: string): void {
    this.query = value;
    this.searchInput$.next(value);
  }

  resetFilters(): void {
    this.query = '';
    this.family = '';
    this.activeFilter = '';
    this.loadProducts();
  }

  loadProducts(): void {
    this.productsSub?.unsubscribe();
    this.loading = true; this.error = ''; this.success = '';
    this.products = [];
    if (this.section === 'documents') this.documents = [];
    const active = this.activeFilter === '' ? undefined : this.activeFilter === 'true';
    this.productsSub = this.api.creditProducts({ q: this.query, family: this.family, active }).pipe(
      switchMap(products => {
        if (this.section !== 'documents') return of({ products, documents: null as RequiredDocument[] | null });
        const selectedExists = products.some(product => product.code === this.selectedCode);
        const code = selectedExists ? this.selectedCode : (products[0]?.code ?? '');
        this.selectedCode = code;
        return code ? this.api.requiredDocuments(code).pipe(map(documents => ({ products, documents })))
          : of({ products, documents: [] as RequiredDocument[] });
      }), finalize(() => this.loading = false)).subscribe({
      next: result => { this.products = result.products; if (result.documents) this.documents = result.documents; },
      error: error => this.fail(error),
    });
  }

  selectProduct(product: CreditProduct): void {
    this.loading = true; this.error = ''; this.selectedProduct = null;
    this.api.creditProduct(product.code).pipe(finalize(() => this.loading = false)).subscribe({
      next: detail => { this.selectedProduct = detail; this.productForm.reset({
        label: detail.label, familyCode: detail.familyCode, annualRate: detail.annualRate,
        minAmount: detail.minAmount, maxAmount: detail.maxAmount, minDurationMonths: detail.minDurationMonths,
        maxDurationMonths: detail.maxDurationMonths, active: detail.active, expectedVersion: detail.version,
      }); }, error: error => this.fail(error),
    });
  }

  saveProduct(): void {
    if (!this.selectedProduct || this.productForm.invalid || this.saving) return;
    const form = this.productForm.getRawValue();
    if (Number(form.minAmount) > Number(form.maxAmount) || form.minDurationMonths > form.maxDurationMonths) {
      this.error = 'Les valeurs minimales doivent être inférieures ou égales aux valeurs maximales.'; return;
    }
    this.saving = true; this.error = ''; this.success = '';
    this.api.updateCreditProduct(this.selectedProduct.code, {
      ...form, annualRate: String(form.annualRate), minAmount: String(form.minAmount), maxAmount: String(form.maxAmount),
    }).pipe(finalize(() => this.saving = false)).subscribe({
      next: updated => {
        this.selectedProduct = null;
        this.productForm.reset({ label: updated.label, familyCode: updated.familyCode, annualRate: updated.annualRate,
          minAmount: updated.minAmount, maxAmount: updated.maxAmount, minDurationMonths: updated.minDurationMonths,
          maxDurationMonths: updated.maxDurationMonths, active: updated.active, expectedVersion: updated.version });
        this.loadProducts(); this.success = 'Nouvelle version du produit enregistrée.';
      },
      error: error => this.fail(error),
    });
  }

  selectCode(code: string): void { this.selectedCode = code; this.documentFormOpen = false; this.resetDocumentForm(); if (code) this.loadDocuments(); else this.documents = []; }

  loadDocuments(): void {
    if (!this.selectedCode) return;
    this.loading = true; this.error = ''; this.documents = [];
    this.api.requiredDocuments(this.selectedCode).pipe(finalize(() => this.loading = false)).subscribe({
      next: rows => this.documents = rows, error: error => this.fail(error),
    });
  }

  editDocument(document: RequiredDocument): void {
    this.documentForm.reset({ id: document.id, label: document.label, required: document.required,
      displayOrder: document.displayOrder, active: document.active, expectedVersion: document.version });
    this.documentFormOpen = true;
  }

  newDocument(): void { this.resetDocumentForm(); this.documentFormOpen = true; }
  private resetDocumentForm(): void { this.documentForm.reset({ id: null, label: '', required: true, displayOrder: this.documents.length, active: true, expectedVersion: null }); }

  saveDocument(): void {
    if (!this.selectedCode || this.documentForm.invalid || this.saving) return;
    const value = this.documentForm.getRawValue();
    this.saving = true; this.error = ''; this.success = '';
    this.api.changeRequiredDocuments(this.selectedCode, [{ ...value, expectedVersion: value.expectedVersion }])
      .pipe(finalize(() => this.saving = false)).subscribe({
        next: rows => { this.documents = rows; this.documentFormOpen = false; this.resetDocumentForm(); this.success = 'Référentiel des pièces mis à jour.'; },
        error: error => this.fail(error),
      });
  }

  private fail(error: unknown): void {
    const status = (error as { status?: number })?.status;
    this.error = status === 403 ? 'Vous n’êtes pas autorisé à modifier ce référentiel.'
      : status === 409 ? 'Les données ont changé. Rechargez-les avant de réessayer.'
        : status === 404 ? 'Le produit ou la pièce demandée est introuvable.'
          : 'Le service est momentanément indisponible. Réessayez.';
  }
}
