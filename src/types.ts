// Types partagés de l'appli Pense-bête

export type TypeAjout = 'tache' | 'rappel' | 'rdv';

/** Les 3 agendas Google utilisés */
export type CleAgenda = 'tache' | 'rappel' | 'rdv';

export type Repetition = 'semaine' | 'mois' | 'annee';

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
  repetition: Repetition | null;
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
};

/** Infos d'un type (les anciens types "idée" / "achat" sont traités comme des tâches) */
export function infoType(t: string): InfoType {
  return TYPES[t as TypeAjout] ?? TYPES.tache;
}

export const ORDRE_TYPES: TypeAjout[] = ['tache', 'rappel', 'rdv'];

export const LIBELLES_AGENDAS: Record<CleAgenda, string> = {
  tache: 'Tâches',
  rappel: 'Rappels',
  rdv: 'Rendez-vous',
};

export const LIBELLES_REPETITION: Record<Repetition, string> = {
  semaine: 'Chaque semaine',
  mois: 'Chaque mois',
  annee: 'Chaque année',
};

export interface Liste {
  id: number;
  nom: string;
  elementId: number | null;
  creeLe: string;
}

export interface ListeResume extends Liste {
  total: number;
  coches: number;
  titreElement: string | null;
}

export interface Article {
  id: number;
  listeId: number;
  texte: string;
  coche: number; // 0 / 1
  ordre: number;
}
