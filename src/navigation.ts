import { TypeAjout } from './types';

export type Ecran =
  | { nom: 'demarrage' }
  | { nom: 'permission' }
  | { nom: 'reglages'; premier?: boolean }
  | { nom: 'retard' }
  | { nom: 'question' }
  | { nom: 'tri'; ids: number[] }
  | { nom: 'agenda' }
  | { nom: 'capture'; type?: TypeAjout; versIdees?: boolean; texte?: string }
  | { nom: 'unjour' }
  | { nom: 'listes' }
  | { nom: 'liste'; id: number; retour?: Ecran };

export type Aller = (e: Ecran) => void;
