// Notifications locales de Pense-bête :
// - rappel quotidien s'il reste des éléments dans la pile
// - tâches "journée entière" : notification le matin à 9 h
// - rappels : notification à l'heure, avec boutons « +1 h », « Demain », « Fait »
// - tâches à une heure précise : notification à l'heure
// - rendez-vous : notification 30 min avant
// C'est la seule source de notifications pour les éléments de Pense-bête (aucune alerte Google).
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import * as db from './db';
import { cleJour, depuisCle, lireHeure, plusJours } from './dates';
import * as cal from './calendar';
import { Element, infoType } from './types';
import { majWidget } from './widget';
import * as sync from './sync';

const CANAL = 'pensebete';
const ID_TRI = 'rappel-tri';
const CATEGORIE_RAPPEL = 'rappel';
const TACHE_FOND = 'PENSEBETE_ACTIONS_NOTIF';
const HEURE_TACHES = 9; // heure de la notification des tâches sans heure
export const HEURE_SOIR = 19; // relance du soir (« Je la fais aujourd'hui »)

// --- Tâche de fond : boutons de notification touchés alors que l'appli est fermée ---
TaskManager.defineTask<Notifications.NotificationTaskPayload>(TACHE_FOND, async ({ data }) => {
  if (data && 'actionIdentifier' in data) {
    await traiterReponse(data as Notifications.NotificationResponse);
    await sync.synchroniser(); // l'appli est fermée : on envoie tout de suite le changement à la base
  }
});

export async function configurerNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  // Canal, boutons des rappels et tâche de fond : préparés en parallèle pour un démarrage rapide
  const canal =
    Platform.OS === 'android'
      ? Notifications.setNotificationChannelAsync(CANAL, { name: 'Pense-bête', importance: Notifications.AndroidImportance.HIGH })
      : Promise.resolve(null);
  // Android affiche au maximum 3 boutons par notification
  const categorie = Notifications.setNotificationCategoryAsync(CATEGORIE_RAPPEL, [
    { identifier: 'plus1h', buttonTitle: '+1 h', options: { opensAppToForeground: false } },
    { identifier: 'demain', buttonTitle: 'Demain', options: { opensAppToForeground: false } },
    { identifier: 'fait', buttonTitle: 'Fait ✔', options: { opensAppToForeground: false } },
  ]);
  const tache = Notifications.registerTaskAsync(TACHE_FOND).catch(() => {}); // déjà enregistrée : ignoré
  const [actuel] = await Promise.all([Notifications.getPermissionsAsync(), canal, categorie, tache]);
  if (!actuel.granted) await Notifications.requestPermissionsAsync();
}

/** Heure du rappel de tri, ou null si désactivé (par défaut 20 h) */
export function heureRappelTri(): number | null {
  const v = db.reglage('heure_rappel_tri');
  if (v === null) return 20;
  if (v === 'off') return null;
  return Number(v);
}

/** À appeler après chaque changement de la pile à planifier (met aussi le widget à jour) */
export async function majRappelTri() {
  majWidget();
  try {
    await Notifications.cancelScheduledNotificationAsync(ID_TRI);
    const n = db.compter('inbox');
    const heure = heureRappelTri();
    if (n === 0 || heure === null) return;
    await Notifications.scheduleNotificationAsync({
      identifier: ID_TRI,
      content: {
        title: 'Pense-bête',
        body: n === 1 ? '1 élément attend d’être planifié' : `${n} éléments attendent d’être planifiés`,
        data: { lien: 'tri' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: heure, minute: 0, channelId: CANAL },
    });
  } catch {
    /* notifications refusées : pas grave */
  }
}

// --- Notifications des éléments ---

function declencheur(quand: Date, el: Element): Notifications.SchedulableNotificationTriggerInput | null {
  const T = Notifications.SchedulableTriggerInputTypes;
  const base = { hour: quand.getHours(), minute: quand.getMinutes(), channelId: CANAL };
  switch (el.repetition) {
    case 'semaine':
      return { type: T.WEEKLY, weekday: quand.getDay() + 1, ...base };
    case 'mois':
      return { type: T.MONTHLY, day: quand.getDate(), ...base };
    case 'annee':
      return { type: T.YEARLY, month: quand.getMonth(), day: quand.getDate(), ...base };
    default:
      if (quand.getTime() <= Date.now()) return null;
      return { type: T.DATE, date: quand, channelId: CANAL };
  }
}

/** Programme la notification Pense-bête d'un élément planifié (si son type en a une) */
export async function programmerNotif(el: Element, p: cal.Planif) {
  const estRappel = el.type === 'rappel';
  let quand: Date;
  let texte: string;
  if (!p.heure) {
    // Journée entière : le matin
    quand = new Date(p.jour.getFullYear(), p.jour.getMonth(), p.jour.getDate(), HEURE_TACHES, 0);
    texte = "Prévu aujourd'hui";
  } else {
    const debut = new Date(p.jour.getFullYear(), p.jour.getMonth(), p.jour.getDate(), p.heure.h, p.heure.m);
    if (el.type === 'rdv') {
      quand = new Date(debut.getTime() - 30 * 60000);
      texte = `Dans 30 min (${String(p.heure.h).padStart(2, '0')}:${String(p.heure.m).padStart(2, '0')})`;
    } else {
      quand = debut;
      texte = estRappel ? el.note || 'Rappel' : 'C’est l’heure';
    }
  }
  const trigger = declencheur(quand, el);
  if (!trigger) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: `el-${el.id}`,
      content: {
        title: `${infoType(el.type).emoji} ${el.titre}`,
        body: texte,
        data: { id: el.id },
        ...(estRappel ? { categoryIdentifier: CATEGORIE_RAPPEL } : {}),
      },
      trigger,
    });
  } catch {
    /* ignoré */
  }
}

/** Annule plusieurs notifications programmées en parallèle */
function annuler(idents: string[]) {
  return Promise.all(idents.map((i) => Notifications.cancelScheduledNotificationAsync(i).catch(() => {})));
}

/**
 * Reprogramme les notifications de tous les pense-bêtes planifiés (après une synchro :
 * éléments ajoutés, déplacés ou supprimés depuis le PC). Les relances ponctuelles (soir / report) sont gardées.
 */
export async function reprogrammerTout() {
  try {
    const prevues = await Notifications.getAllScheduledNotificationsAsync();
    await annuler(prevues.map((n) => n.identifier).filter((i) => /^el-\d+$/.test(i)));
    for (const el of db.planifies()) {
      if (el.statut !== 'planifie') continue;
      const p = cal.planifActuelle(el);
      if (p) await programmerNotif(el, p);
    }
  } catch {
    /* ignoré */
  }
}

// Après chaque synchro qui a reçu des changements : notifications, rappel du tri et widget à jour
sync.siRecu(async () => {
  await reprogrammerTout();
  await majRappelTri();
});

export async function annulerNotif(id: number) {
  await annuler([`el-${id}`, `el-${id}-report`, `el-${id}-soir`, `tache-${id}`]);
}

/** Annule seulement les relances ponctuelles (soir / report), pas la notification habituelle d'une série */
export async function annulerRelances(id: number) {
  await annuler([`el-${id}-report`, `el-${id}-soir`]);
}

/** Retire de l'écran les notifications affichées pour cet élément */
export async function retirerNotifsAffichees(id: number) {
  try {
    const affichees = await Notifications.getPresentedNotificationsAsync();
    for (const n of affichees) {
      if (Number((n.request.content.data as { id?: number })?.id) === id) {
        await Notifications.dismissNotificationAsync(n.request.identifier);
      }
    }
  } catch {
    /* ignoré */
  }
}

/** « Je la fais aujourd'hui » : la notification revient ce soir (ou dans 1 h s'il est déjà tard) */
export async function relancerCeSoir(el: Element) {
  const soir = new Date();
  soir.setHours(HEURE_SOIR, 0, 0, 0);
  const quand = soir.getTime() > Date.now() + 15 * 60000 ? soir : new Date(Date.now() + 60 * 60000);
  await Notifications.scheduleNotificationAsync({
    identifier: `el-${el.id}-soir`,
    content: { title: `${infoType(el.type).emoji} ${el.titre}`, body: 'Alors, c’est fait ?', data: { id: el.id } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quand, channelId: CANAL },
  });
  return quand;
}

/** Tâche répétée reportée : seulement une notification ponctuelle (la série ne bouge pas) */
export async function notifPonctuelle(el: Element, quand: Date) {
  await Notifications.scheduleNotificationAsync({
    identifier: `el-${el.id}-report`,
    content: { title: `${infoType(el.type).emoji} ${el.titre}`, body: 'Tâche reportée', data: { id: el.id } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quand, channelId: CANAL },
  });
}

// --- Boutons « +1 h », « Demain », « Fait » ---

export async function traiterReponse(rep: Notifications.NotificationResponse) {
  const action = rep.actionIdentifier;
  if (!['plus1h', 'demain', 'fait'].includes(action)) return;
  const id = Number((rep.notification.request.content.data as { id?: number })?.id);
  try {
    await Notifications.dismissNotificationAsync(rep.notification.request.identifier);
  } catch {
    /* ignoré */
  }
  const el = id ? db.lire(id) : null;
  if (!el) return;

  if (action === 'fait') {
    // Un rappel répété reste actif pour les fois suivantes
    if (!el.repetition) await cal.marquerFait(el);
    return;
  }

  // Nouvelle date/heure
  let quand: Date;
  if (action === 'plus1h') {
    quand = new Date(Date.now() + 60 * 60000);
    quand.setSeconds(0, 0);
  } else {
    const h = lireHeure(el.heure) ?? { h: 9, m: 0 };
    const demain = plusJours(new Date(), 1);
    quand = new Date(demain.getFullYear(), demain.getMonth(), demain.getDate(), h.h, h.m);
  }

  if (el.repetition) {
    // Rappel répété : on ne déplace pas toute la série, juste une notification ponctuelle
    await Notifications.scheduleNotificationAsync({
      identifier: `el-${el.id}-report`,
      content: {
        title: `${infoType(el.type).emoji} ${el.titre}`,
        body: 'Rappel reporté',
        data: { id: el.id },
        categoryIdentifier: CATEGORIE_RAPPEL,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quand, channelId: CANAL },
    });
    return;
  }
  await cal.reporter(el, {
    jour: depuisCle(cleJour(quand)),
    heure: { h: quand.getHours(), m: quand.getMinutes() },
    dureeMin: el.dureeMin,
  });
}
