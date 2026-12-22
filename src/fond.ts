// File de travaux en arrière-plan : l'écran est mis à jour tout de suite,
// les échanges avec l'agenda et les notifications se font ensuite, un par un, dans l'ordre.
import { Alert } from 'react-native';

let chaine: Promise<void> = Promise.resolve();
let enCours = 0;
const abonnes = new Set<() => void>();

/** Ajoute un travail à la file. `siEchec` permet d'annuler la modification locale en cas d'erreur. */
export function enFond(libelle: string, travail: () => Promise<void>, siEchec?: () => void) {
  enCours++;
  chaine = chaine
    .then(travail)
    .catch((e: any) => {
      try {
        siEchec?.();
      } catch {
        /* ignoré */
      }
      Alert.alert(`${libelle} : échec`, e?.message ?? String(e));
    })
    .finally(() => {
      enCours--;
      if (enCours === 0) abonnes.forEach((f) => f());
    });
}

/** Attend la fin de tous les travaux en cours (utile en tâche de fond, avant que l'appli se rendorme) */
export function attendreFond(): Promise<void> {
  return chaine;
}

export function fondEnCours(): boolean {
  return enCours > 0;
}

/** Prévient quand la file se vide (pour rafraîchir l'affichage de l'agenda) */
export function quandFondTermine(f: () => void): () => void {
  abonnes.add(f);
  return () => abonnes.delete(f);
}
