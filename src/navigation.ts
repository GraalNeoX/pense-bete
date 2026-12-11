export type Ecran =
  | { nom: 'demarrage' }
  | { nom: 'permission' }
  | { nom: 'reglages'; premier?: boolean }
  | { nom: 'retard' }
  | { nom: 'question' }
  | { nom: 'tri'; ids: number[] }
  | { nom: 'agenda' }
  | { nom: 'capture' }
  | { nom: 'unjour' };

export type Aller = (e: Ecran) => void;
