// Synchronisation avec la base commune (Google Sheet + Apps Script)
// - après chaque modification locale (regroupée sur ~1,5 s)
// - à l'ouverture et au retour dans l'appli
// - en arrière-plan toutes les ~15-30 min (programmation des notifications des éléments ajoutés depuis le PC)
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import * as db from './db';

const TACHE_SYNC = 'PENSEBETE_SYNC';

export type EtatSync = { statut: 'non-configure' | 'ok' | 'en-cours' | 'erreur'; derniere: number | null; erreur?: string };

let etat: EtatSync = { statut: 'non-configure', derniere: null };
const abonnes = new Set<(e: EtatSync) => void>();
let enCours: Promise<boolean> | null = null;
let aRefaire = false;
let minuterie: ReturnType<typeof setTimeout> | null = null;
/** Appelé après une synchro qui a reçu des changements (notifications, widget…) — branché par notifications.ts */
let apresReception: (() => Promise<void>) | null = null;

export function siRecu(f: () => Promise<void>) {
  apresReception = f;
}

function changerEtat(e: Partial<EtatSync>) {
  etat = { ...etat, ...e };
  abonnes.forEach((f) => f(etat));
}

export function etatSync(): EtatSync {
  return etat;
}

/** S'abonner aux changements d'état (l'accueil se rafraîchit après une synchro) */
export function suivreSync(f: (e: EtatSync) => void): () => void {
  abonnes.add(f);
  return () => {
    abonnes.delete(f);
  };
}

// ---------- Configuration (adresse de la base + clé) ----------

export function configuration(): { url: string; cle: string } | null {
  const url = db.reglage('sync_url');
  const cle = db.reglage('sync_cle');
  return url && cle ? { url, cle } : null;
}

export function estConfiguree(): boolean {
  return !!configuration();
}

/** Lien reçu depuis la page de connexion : pensebete://connexion?url=…&cle=… */
export function configurerDepuisLien(lien: string): boolean {
  const url = /[?&]url=([^&]+)/.exec(lien)?.[1];
  const cle = /[?&]cle=([^&]+)/.exec(lien)?.[1];
  if (!url || !cle) return false;
  db.enregistrerReglage('sync_url', decodeURIComponent(url));
  db.enregistrerReglage('sync_cle', decodeURIComponent(cle));
  db.enregistrerReglage('sync_depuis', '0'); // tout récupérer
  changerEtat({ statut: 'ok', erreur: undefined });
  return true;
}

export function deconnecter() {
  db.enregistrerReglage('sync_url', null);
  db.enregistrerReglage('sync_cle', null);
  changerEtat({ statut: 'non-configure' });
}

// ---------- Appels à la base ----------

export async function appeler<T = any>(action: string, donnees: Record<string, unknown> = {}): Promise<T> {
  const conf = configuration();
  if (!conf) throw new Error("Pense-bête n'est pas encore relié à ta base (Réglages → Connexion).");
  const rep = await fetch(conf.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ cle: conf.cle, action, ...donnees }),
  });
  const texte = await rep.text();
  let json: any;
  try {
    json = JSON.parse(texte);
  } catch {
    throw new Error('Réponse inattendue de la base (vérifie le déploiement Apps Script).');
  }
  if (!json.ok) throw new Error(json.erreur || 'Erreur de la base');
  return json as T;
}

// ---------- Synchronisation ----------

async function faireSync(): Promise<boolean> {
  const envoi = db.lignesAEnvoyer();
  const depuis = Number(db.reglage('sync_depuis') || 0);
  const rep = await appeler<{ maintenant: number; elements: db.LigneDistante[]; listes: db.LigneDistante[]; articles: db.LigneDistante[] }>('sync', {
    depuis,
    ...envoi,
  });
  db.marquerEnvoyees(envoi);
  const recu = db.appliquerRecues(rep);
  // Petite marge pour ne rien rater entre deux appareils
  db.enregistrerReglage('sync_depuis', String(Math.max(0, rep.maintenant - 2000)));
  return recu;
}

/** Lance une synchronisation (une seule à la fois ; si on en redemande une pendant, elle est refaite ensuite) */
export function synchroniser(): Promise<boolean> {
  if (!estConfiguree()) {
    changerEtat({ statut: 'non-configure' });
    return Promise.resolve(false);
  }
  if (enCours) {
    aRefaire = true;
    return enCours;
  }
  changerEtat({ statut: 'en-cours' });
  enCours = (async () => {
    let recuAuMoinsUneFois = false;
    try {
      do {
        aRefaire = false;
        if (await faireSync()) recuAuMoinsUneFois = true;
      } while (aRefaire);
      changerEtat({ statut: 'ok', derniere: Date.now(), erreur: undefined });
    } catch (e: any) {
      changerEtat({ statut: 'erreur', erreur: e?.message ?? String(e) });
    } finally {
      enCours = null;
    }
    if (recuAuMoinsUneFois && apresReception) await apresReception().catch(() => {});
    return recuAuMoinsUneFois;
  })();
  return enCours;
}

/** Après une modification locale : synchro regroupée (évite un appel par clic) */
export function planifierSync(delaiMs = 1500) {
  if (minuterie) clearTimeout(minuterie);
  minuterie = setTimeout(() => {
    minuterie = null;
    synchroniser();
  }, delaiMs);
}

// Toute modification de la base locale déclenche une synchro
db.quandModifie(() => planifierSync());

// ---------- Arrière-plan ----------

TaskManager.defineTask(TACHE_SYNC, async () => {
  try {
    await synchroniser();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function activerSyncArrierePlan() {
  try {
    if (!(await TaskManager.isTaskRegisteredAsync(TACHE_SYNC))) {
      await BackgroundTask.registerTaskAsync(TACHE_SYNC, { minimumInterval: 20 });
    }
  } catch {
    /* indisponible sur cet appareil */
  }
}
