import { AuthUser } from '../core/models/auth-session.model';

export interface WorkspaceNavigationItem {
  readonly label: string;
  readonly path: string;
  readonly permission: string;
  readonly activeScope?: 'clients' | 'dossier';
  readonly queryStatus?: string;
}

export interface WorkspaceNavigationGroup {
  readonly label: string;
  readonly items: readonly WorkspaceNavigationItem[];
}

const home = (label = 'Accueil'): WorkspaceNavigationGroup => ({
  label: 'Pilotage',
  items: [{ label, path: '/home', permission: 'UC-060' }],
});

const clientRead = (): WorkspaceNavigationGroup => ({ label: 'Relation client', items: [
  { label: 'Clients', path: '/clients', permission: 'UC-008', activeScope: 'clients' },
  { label: 'Simulations', path: '/simulations', permission: 'UC-010' },
] });

export const WORKSPACE_NAVIGATION: Readonly<Record<AuthUser['role'], readonly WorkspaceNavigationGroup[]>> = {
  conseiller: [
    home(),
    clientRead(),
    { label: 'Dossiers', items: [
      { label: 'Mes dossiers', path: '/dossiers', permission: 'UC-012', activeScope: 'dossier' },
      { label: 'Créer un dossier', path: '/dossiers/nouveau', permission: 'UC-011' },
      { label: 'Contrats à suivre', path: '/dossiers', permission: 'UC-012', activeScope: 'dossier', queryStatus: 'ACCEPTE' },
    ] },
    { label: 'Crédits', items: [{ label: 'Crédits mis en place', path: '/credits', permission: 'UC-038' }] },
    { label: 'Suivi post-octroi', items: [
      { label: 'Impayés et recouvrement', path: '/impayes', permission: 'UC-043' },
      { label: 'Simuler une recharge', path: '/recharges', permission: 'UC-045' },
      { label: 'Demander une mainlevée', path: '/mainlevees', permission: 'UC-050' },
      { label: 'Assurances', path: '/assurances', permission: 'UC-071' },
    ] },
  ],
  analyste: [
    home('Tableau de bord'),
    clientRead(),
    { label: 'Consultation des dossiers', items: [
      { label: 'Dossiers', path: '/dossiers', permission: 'UC-012', activeScope: 'dossier' },
    ] },
    { label: 'Instruction', items: [
      { label: 'Dossiers à traiter', path: '/analyses/a-traiter', permission: 'UC-020' },
      { label: 'Mes dossiers affectés', path: '/analyses/mes-dossiers', permission: 'UC-020' },
    ] },
    { label: 'Décision', items: [
      { label: 'Décisions en attente', path: '/analyses/decisions', permission: 'UC-028' },
    ] },
    { label: 'Crédits', items: [{ label: 'Crédits mis en place', path: '/credits', permission: 'UC-038' }] },
    { label: 'Suivi post-octroi', items: [
      { label: 'Impayés (consultation)', path: '/impayes', permission: 'UC-043' },
      { label: 'Simuler une recharge', path: '/recharges', permission: 'UC-045' },
      { label: 'Assurances (consultation)', path: '/assurances', permission: 'UC-071' },
    ] },
  ],
  responsable: [
    home('Tableau de bord'),
    clientRead(),
    { label: 'Dossiers', items: [
      { label: 'Dossiers à superviser', path: '/dossiers', permission: 'UC-012', activeScope: 'dossier' },
      { label: 'Contrats à signer', path: '/dossiers', permission: 'UC-012', activeScope: 'dossier', queryStatus: 'ACCEPTE' },
    ] },
    { label: 'Supervision', items: [
      { label: 'File à superviser', path: '/analyses/a-traiter', permission: 'UC-020' },
      { label: 'Mes dossiers affectés', path: '/analyses/mes-dossiers', permission: 'UC-020' },
    ] },
    { label: 'Décision', items: [
      { label: 'Décisions à examiner', path: '/analyses/decisions', permission: 'UC-028' },
    ] },
    { label: 'Crédits', items: [{ label: 'Crédits mis en place', path: '/credits', permission: 'UC-038' }] },
    { label: 'Suivi post-octroi', items: [
      { label: 'Impayés et recouvrement', path: '/impayes', permission: 'UC-043' },
      { label: 'Recharges', path: '/recharges', permission: 'UC-045' },
      { label: 'Mainlevées', path: '/mainlevees', permission: 'UC-050' },
      { label: 'Assurances', path: '/assurances', permission: 'UC-071' },
    ] },
  ],
  administrateur: [
    home('Tableau de bord'),
    clientRead(),
    { label: 'Dossiers et supervision', items: [
      { label: 'Dossiers', path: '/dossiers', permission: 'UC-012', activeScope: 'dossier' },
      { label: 'File d’analyse', path: '/analyses/a-traiter', permission: 'UC-020' },
      { label: 'Décisions', path: '/analyses/decisions', permission: 'UC-028' },
    ] },
    { label: 'Crédits et suivi', items: [
      { label: 'Crédits mis en place', path: '/credits', permission: 'UC-038' },
      { label: 'Impayés', path: '/impayes', permission: 'UC-043' },
      { label: 'Recharges', path: '/recharges', permission: 'UC-045' },
      { label: 'Mainlevées', path: '/mainlevees', permission: 'UC-050' },
      { label: 'Assurances', path: '/assurances', permission: 'UC-071' },
    ] },
    { label: 'Administration', items: [
      { label: 'Utilisateurs', path: '/admin/utilisateurs', permission: 'UC-062' },
      { label: 'Rôles et permissions', path: '/admin/roles', permission: 'UC-064' },
      { label: 'Types de crédits', path: '/admin/types-credits', permission: 'UC-065' },
      { label: 'Pièces requises', path: '/admin/pieces-requises', permission: 'UC-066' },
      { label: 'Habilitations financières', path: '/admin/habilitations', permission: 'UC-067' },
      { label: 'Paramètres système', path: '/admin/parametres', permission: 'UC-068' },
      { label: 'Journaux d’audit', path: '/admin/audit', permission: 'UC-069' },
      { label: 'Taux des assurances', path: '/admin/assurances', permission: 'UC-070' },
    ] },
  ],
};
