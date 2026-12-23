import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AlertBannerComponent, EmptyStateComponent, ErrorStateComponent, KpiCardComponent, LoadingStateComponent, PageHeaderComponent, StatusBadgeComponent, ToastComponent } from './ui-primitives.component';
import { DataTableComponent, FileUploadComponent, FilterBarComponent, PaginationComponent, SearchableSelectComponent, UiColumn } from './ui-data.component';
import { ConfirmDialogComponent, ModalFormComponent } from './ui-dialog.component';
import { DetailTabsComponent, HistoryTimelineComponent, WorkflowStepperComponent } from './ui-workflow.component';

@Component({
 selector:'c360-ui-foundation-demo', standalone:true, changeDetection:ChangeDetectionStrategy.OnPush,
 imports:[CommonModule,AlertBannerComponent,EmptyStateComponent,ErrorStateComponent,KpiCardComponent,LoadingStateComponent,PageHeaderComponent,StatusBadgeComponent,ToastComponent,DataTableComponent,FileUploadComponent,FilterBarComponent,PaginationComponent,SearchableSelectComponent,ConfirmDialogComponent,ModalFormComponent,DetailTabsComponent,HistoryTimelineComponent,WorkflowStepperComponent],
 template:`<main class="demo">
  <div class="demo-note"><strong>Démo UI-01</strong><span>Données fictives de démonstration uniquement. Aucun appel métier ni donnée de production.</span></div>
  <c360-page-header eyebrow="Fondation UI" title="Dossiers de crédit" description="Démonstration isolée des composants partagés.">
   <button page-actions type="button" (click)="openForm=true">Nouveau dossier</button>
  </c360-page-header>
  <section class="kpis"><c360-kpi-card label="Dossiers affichés" value="3" detail="Exemple fictif"/><c360-kpi-card label="En instruction" value="1"/><c360-kpi-card label="À compléter" value="1"/></section>
  <section class="panel"><h2>Liste</h2><c360-filter-bar [options]="statuses" (apply)="applyFilters($event)"/><c360-data-table [columns]="columns" [rows]="filteredRows" caption="Dossiers fictifs" rowActionLabel="Ouvrir" (rowAction)="selected=$event"/><c360-pagination [page]="1" [pageCount]="2" (pageChange)="pageMessage='Page '+$event"/></section>
  <section class="panel"><h2>Détail · {{selected['reference']}}</h2><c360-status-badge label="EN_ANALYSE" tone="info"/><c360-detail-tabs [tabs]="tabs" [activeId]="activeTab" (activeIdChange)="activeTab=$event"/><p role="tabpanel" class="tab-content">{{activeTabLabel}}</p></section>
  <section class="panel"><h2>Notification persistante · démonstration</h2><article class="notification"><span class="unread" *ngIf="!notificationRead">Non lue</span><strong>Pièce reçue</strong><p>Un justificatif a été ajouté au dossier fictif DEMO-1042.</p><time>07/12/2026 10:15</time><button type="button" (click)="notificationRead=true">Marquer comme lue</button><small *ngIf="notificationRead">Notification lue dans cette démonstration.</small></article></section>
  <section class="panel"><h2>Workflow</h2><c360-workflow-stepper [steps]="steps" [activeIndex]="2"/></section>
  <section class="panel"><h2>Historique</h2><c360-history-timeline [events]="history"/></section>
  <section class="panel"><h2>Alertes et interactions</h2><c360-alert-banner title="Pièce manquante" tone="warning">Justificatif de domicile à fournir (exemple).</c360-alert-banner><c360-alert-banner title="Information" tone="info">Les données sont fictives et isolées.</c360-alert-banner><button type="button" (click)="confirmOpen=true">Tester la confirmation</button><button type="button" (click)="toastVisible=true">Tester le toast</button><c360-toast *ngIf="toastVisible" message="Action de démonstration enregistrée." tone="success" (dismiss)="toastVisible=false"/></section>
  <section class="panel"><h2>Champs partagés</h2><div class="field-grid"><c360-searchable-select label="Produit fictif" [options]="products" (selectedValueChange)="selectedProduct=$event"/><c360-file-upload label="Pièce exemple"/></div><p *ngIf="selectedProduct">Valeur sélectionnée: {{selectedProduct}}</p><p aria-live="polite">{{pageMessage}}</p></section>
  <section class="panel states"><h2>États</h2><c360-loading-state label="Chargement de démonstration"/><c360-empty-state title="Aucun résultat" description="État vide illustratif."/><c360-error-state message="Erreur illustrative" [retryable]="true" (retry)="pageMessage='Nouvelle tentative (démo)'"/></section>
  <c360-modal-form [open]="openForm" eyebrow="Nouvelle opération" title="Créer un dossier fictif" (dismiss)="openForm=false"><form modal-body #demoForm (submit)="$event.preventDefault();save(demoForm)"><label>Référence d’exemple<input name="reference" required value="DEMO-1042"/></label><label>Montant simulé<input name="amount" type="number" min="1" required value="100000"/></label></form><div modal-actions><button type="button" (click)="openForm=false">Annuler</button><button type="button" [disabled]="saving" (click)="save(demoForm)">{{saving?'Enregistrement…':'Enregistrer'}}</button></div></c360-modal-form>
  <c360-confirm-dialog [open]="confirmOpen" title="Confirmer l’action de démonstration" message="Aucune donnée métier ne sera modifiée." [busy]="saving" (cancel)="confirmOpen=false" (confirm)="confirm()"/>
 </main>`,
 styles:[`.demo{display:grid;gap:1.25rem;max-width:76rem;margin:0 auto;padding:clamp(1rem,3vw,2rem);color:var(--ds-text)}.demo-note{display:flex;gap:.75rem;align-items:center;padding:.75rem 1rem;border:1px solid #FCD34D;border-radius:var(--ds-radius-md);background:#FFFBEB;color:#78350F}.demo-note span{font-size:var(--ds-font-size-sm)}.demo .panel{display:grid;gap:1rem;padding:1.25rem;border:1px solid var(--ds-border);border-radius:var(--ds-radius-lg);background:#fff;box-shadow:var(--ds-shadow-sm)}.panel h2{margin:0;color:var(--ds-navy);font-size:var(--ds-font-size-lg)}.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}.field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem}.notification{display:grid;justify-items:start;gap:.35rem;padding:.9rem;border:1px solid var(--ds-border);border-radius:var(--ds-radius-md)}.notification p{margin:0;color:var(--ds-text-secondary)}.notification time,.notification small{color:var(--ds-text-secondary);font-size:var(--ds-font-size-xs)}.unread{color:var(--ds-orange);font-size:var(--ds-font-size-xs);font-weight:800}.tab-content{min-height:3rem;margin:0;padding:1rem;background:var(--ds-background);border-radius:var(--ds-radius-sm)}button{min-height:2.5rem;padding:.55rem .85rem;border:1px solid var(--ds-border);border-radius:var(--ds-radius-sm);background:#fff;color:var(--ds-text);font-weight:650;cursor:pointer}button:hover:not(:disabled){border-color:var(--ds-orange)}button:disabled{opacity:.6;cursor:not-allowed}form[modal-body]{display:grid;gap:.75rem}form[modal-body] label{display:grid;gap:.35rem}form[modal-body] input{height:2.7rem}.states{grid-template-columns:1fr 1fr;align-items:start}.states h2{grid-column:1/-1}@media(max-width:700px){.kpis{grid-template-columns:1fr}.field-grid,.states{grid-template-columns:1fr}.demo-note{align-items:flex-start;flex-direction:column}}`]
})
export class UiFoundationDemoComponent {
 readonly columns:UiColumn[]=[{key:'reference',label:'Référence'},{key:'client',label:'Client'},{key:'product',label:'Produit'},{key:'amount',label:'Montant'},{key:'status',label:'Statut'}];
 readonly rows:Record<string,string|number>[]=[
  {reference:'DEMO-1042',client:'Nadia Exemple',product:'Habitat démo',amount:'100 000,00 MAD',status:'EN_ANALYSE'},
  {reference:'DEMO-1043',client:'Youssef Fictif',product:'Auto démo',amount:'85 000,00 MAD',status:'A_COMPLETER'},
  {reference:'DEMO-1044',client:'Salma Exemple',product:'Équipement démo',amount:'42 500,00 MAD',status:'ACCEPTE'},
 ];
 readonly statuses=[{value:'EN_ANALYSE',label:'En analyse'},{value:'A_COMPLETER',label:'À compléter'}];
 readonly products=[{value:'habitat',label:'Habitat démo'},{value:'auto',label:'Auto démo'}];
 readonly tabs=[{id:'resume',label:'Résumé'},{id:'documents',label:'Documents'},{id:'historique',label:'Historique'}];
 readonly steps=[{label:'Dossier créé'},{label:'Documents'},{label:'Analyse'},{label:'Décision'},{label:'Contrat'}];
 readonly history=[{title:'Dossier transmis à l’analyse',date:'2026-12-07T09:00:00Z',actor:'Conseiller de démonstration'},{title:'Analyse commencée',date:'2026-12-07T10:15:00Z',description:'Événement fictif'}];
 filteredRows=this.rows; selected=this.rows[0]; activeTab='resume'; openForm=false;confirmOpen=false;toastVisible=false;notificationRead=false;saving=false;selectedProduct='';pageMessage='';
 get activeTabLabel():string{return this.tabs.find(tab=>tab.id===this.activeTab)?.label??'';}
 applyFilters(value:{query:string;filter:string}):void{const q=value.query.toLocaleLowerCase('fr');this.filteredRows=this.rows.filter(row=>(!q||Object.values(row).some(cell=>String(cell).toLocaleLowerCase('fr').includes(q)))&&(!value.filter||row['status']===value.filter));}
 save(form:HTMLFormElement):void{if(!form.reportValidity())return;this.openForm=false;this.toastVisible=true;this.pageMessage='Enregistré dans la démonstration locale.';}
 confirm():void{this.confirmOpen=false;this.toastVisible=true;}
}
