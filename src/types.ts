// Types partagés de l'appli Pense-bête

export type TypeAjout = 'tache' | 'rappel' | 'rdv' | 'idee' | 'achat';

/** Les 3 agendas Google utilisés (idées et achats datés vont dans "Tâches"). */
export type CleAgenda = 'tache' | 'rappel' | 'rdv';

export type Statut =
  | 'inbox' // dans la pile à planifier plus tard
  | 'planifie' // envoyé dans Google Calendar
  | 'unjour' // dans la boîte à idées (gardé sans date)
  | 'fait'
  | 'abandonne';

export interface Element {
  id: number;
  type: TypeAjout;
  titre: string;
  note: string;
  statut: Statut;
  eventId: string | null;
  /** Jour local au format AAAA-MM-JJ (null si pas planifié) */
  jour: string | null;
  /** Heure "HH:MM" ou null si journée entière */
  heure: string | null;
  dureeMin: number;
  creeLe: string;
}

export interface InfoType {
  libelle: string;
  emoji: string;
  couleur: string;
  agenda: CleAgenda;
  /** Faut-il obligatoirement une heure ? */
  heureObligatoire: boolean;
}

export const TYPES: Record<TypeAjout, InfoType> = {
  tache: { libelle: 'Tâche', emoji: '✅', couleur: '#2E7D32', agenda: 'tache', heureObligatoire: false },
  rappel: { libelle: 'Rappel', emoji: '⏰', couleur: '#E65100', agenda: 'rappel', heureObligatoire: true },
  rdv: { libelle: 'Rendez-vous', emoji: '📅', couleur: '#1565C0', agenda: 'rdv', heureObligatoire: true },
  idee: { libelle: 'Idée', emoji: '💡', couleur: '#8E24AA', agenda: 'tache', heureObligatoire: false },
  achat: { libelle: 'Achat', emoji: '🛒', couleur: '#00838F', agenda: 'tache', heureObligatoire: false },
};

export const ORDRE_TYPES: TypeAjout[] = ['tache', 'rappel', 'rdv', 'idee', 'achat'];

export const LIBELLES_AGENDAS: Record<CleAgenda, string> = {
  tache: 'Tâches (et idées / achats datés)',
  rappel: 'Rappels',
  rdv: 'Rendez-vous',
};
