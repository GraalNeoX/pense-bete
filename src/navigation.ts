import { TypeAjout } from './types';

export type ModeCapture = TypeAjout | 'idee' | 'liste';

export type Ecran =
  | { nom: 'demarrage' }
  | { nom: 'permission' }
  | { nom: 'reglages'; premier?: boolean }
  | { nom: 'retard'; depuisAccueil?: boolean }
  | { nom: 'question' }
  | { nom: 'tri'; ids: number[] }
  | { nom: 'agenda' }
  | { nom: 'capture'; type?: TypeAjout; versIdees?: boolean; mode?: ModeCapture; texte?: string }
  | { nom: 'unjour' }
  | { nom: 'listes' }
  | { nom: 'liste'; id: number; retour?: Ecran }
  | { nom: 'tacheDuJour'; id: number };

export type Aller = (e: Ecran) => void;
