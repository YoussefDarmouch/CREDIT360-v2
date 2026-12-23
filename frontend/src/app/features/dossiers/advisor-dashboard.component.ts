import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DossierApiService, DossierDashboard } from '../../core/services/dossier-api.service';

@Component({
  selector: 'c360-advisor-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe],
  template: `
    <section class="heading"><div><p class="eyebrow">ESPACE CONSEILLER</p><h1>Tableau de bord</h1><p>Suivi de votre portefeuille et de vos dossiers.</p></div><a class="primary" routerLink="/dossiers/nouveau">Nouveau dossier</a></section>
    @if (loading) { <p class="state" role="status">Chargement des indicateurs…</p> }
    @else if (error) { <div class="notice error" role="alert">{{ error }} <button type="button" (click)="load()">Réessayer</button></div> }
    @else if (data) {
      <section class="metrics" aria-label="Indicateurs de votre espace">
        <article><span>Clients accessibles</span><strong>{{ data.accessibleClients }}</strong><a routerLink="/clients">Voir les clients</a></article>
        <article><span>Mes dossiers</span><strong>{{ data.totalApplications }}</strong><a routerLink="/dossiers">Consulter les dossiers</a></article>
        <article><span>À compléter</span><strong>{{ count('A_COMPLETER') }}</strong></article>
        <article><span>En analyse</span><strong>{{ count('EN_ANALYSE') }}</strong></article>
      </section>
      <section class="panel data-distribution"><div class="section-head"><div><p class="eyebrow">PORTEFEUILLE</p><h2>Répartition par statut</h2></div><span>{{ data.totalApplications }} dossier(s)</span></div><ul class="distribution-list">@for (entry of statusEntries; track entry[0]) { <li><div><span>{{ statusLabel(entry[0]) }}</span><strong>{{ entry[1] }}</strong></div><progress [max]="statusMax" [value]="entry[1]" [attr.aria-label]="statusLabel(entry[0]) + ' : ' + entry[1] + ' dossiers'"></progress></li> }</ul></section>
      <section class="panel"><div class="section-head"><div><p class="eyebrow">ACTIVITÉ</p><h2>Dossiers récemment mis à jour</h2></div><a routerLink="/dossiers">Tous mes dossiers</a></div>
        @if (data.recentlyUpdated.length === 0) { <p class="empty">Aucun dossier à afficher pour le moment.</p> }
        @else { <div class="table-wrap"><table><thead><tr><th>Référence</th><th>Client</th><th>Produit</th><th>Montant</th><th>Statut</th><th>Mis à jour</th><th></th></tr></thead><tbody>
          @for (item of data.recentlyUpdated; track item.id) { <tr><td>{{ item.reference }}</td><td>{{ item.clientName }}</td><td>{{ item.productLabel }}</td><td>{{ item.requestedAmount }} MAD</td><td><span class="badge">{{ statusLabel(item.status) }}</span></td><td>{{ item.updatedAt | date:'short' }}</td><td><a [routerLink]="['/dossiers', item.reference]">Ouvrir</a></td></tr> }
        </tbody></table></div> }
      </section>
    }
  `,
  styles: [`
    :host{display:block}.heading,.section-head{display:flex;align-items:center;justify-content:space-between;gap:1rem}.heading{margin-bottom:1.2rem}.heading h1{margin:.3rem 0;color:var(--text-primary)}.heading p:last-child{margin:0;color:var(--text-secondary)}.eyebrow{margin:0;color:var(--primary-text);font-size:.7rem;font-weight:700;letter-spacing:.1em}.primary{padding:.7rem 1rem;border-radius:var(--radius-sm);background:var(--primary);color:var(--text-on-primary);text-decoration:none;font-weight:600}.primary:hover{background:var(--primary-hover)}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:.8rem;margin-bottom:1rem}.metrics article,.panel{padding:1.1rem;border:1px solid var(--border-default);border-radius:var(--radius-lg);background:var(--bg-surface);box-shadow:var(--shadow-sm)}.metrics article{display:grid;gap:.45rem}.metrics span{color:var(--text-secondary);font-size:.82rem}.metrics strong{color:var(--text-primary);font-size:1.6rem}.metrics a,.section-head>a,td a{color:var(--primary-text);font-size:.8rem;font-weight:600}.section-head h2{margin:.25rem 0;color:var(--text-primary);font-size:1.15rem}.table-wrap{overflow:auto;margin-top:.8rem}table{width:100%;border-collapse:collapse;text-align:left;font-size:.82rem}th,td{padding:.7rem .55rem;border-bottom:1px solid var(--border-default)}th{background:var(--bg-surface-subtle);color:var(--text-secondary);font-size:.68rem;text-transform:uppercase}.badge{padding:.25rem .5rem;border-radius:999px;background:var(--info-soft);color:var(--info);font-size:.72rem}.state,.empty{padding:1rem;text-align:center;color:var(--text-muted)}.notice{padding:.8rem;border-radius:var(--radius-sm)}.notice.error{background:var(--danger-soft);color:var(--danger)}button{margin-left:.5rem}.panel{margin-top:1rem}@media(max-width:620px){.heading,.section-head{align-items:flex-start;flex-direction:column}}
  `],
})
export class AdvisorDashboardComponent implements OnInit {
  private readonly api = inject(DossierApiService);
  data: DossierDashboard | null = null;
  loading = false;
  error = '';
  get statusEntries(): [string, number][] { return Object.entries(this.data?.applicationsByStatus ?? {}); }
  get statusMax(): number { return Math.max(1, ...this.statusEntries.map(([, count]) => count)); }
  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading = true; this.error = '';
    this.api.dashboard().subscribe({ next: data => { this.data = data; this.loading = false; },
      error: () => { this.loading = false; this.error = 'Le tableau de bord n’a pas pu être chargé.'; } });
  }
  count(status: string): number { return this.data?.applicationsByStatus[status] ?? 0; }
  statusLabel(status: string): string { return status.replaceAll('_', ' ').toLocaleLowerCase('fr-FR'); }
}
