// Notifications locales : rappel quotidien du tri + notification le matin pour les tâches "journée entière"
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import * as db from './db';
import { Element, TYPES } from './types';

const CANAL = 'pensebete';
const ID_TRI = 'rappel-tri';
const HEURE_TACHES = 9; // heure de la notification des tâches sans heure

export async function configurerNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: 'Pense-bête',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const actuel = await Notifications.getPermissionsAsync();
  if (!actuel.granted) await Notifications.requestPermissionsAsync();
}

/** Heure du rappel de tri, ou null si désactivé (par défaut 20 h) */
export function heureRappelTri(): number | null {
  const v = db.reglage('heure_rappel_tri');
  if (v === null) return 20;
  if (v === 'off') return null;
  return Number(v);
}

/** À appeler après chaque changement de la boîte de réception */
export async function majRappelTri() {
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
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: heure, minute: 0, channelId: CANAL },
    });
  } catch {
    /* notifications refusées : pas grave */
  }
}

export async function programmerNotifTache(el: Element, jour: Date) {
  const quand = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), HEURE_TACHES, 0);
  if (quand.getTime() <= Date.now()) return;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: `tache-${el.id}`,
      content: { title: `${TYPES[el.type].emoji} ${el.titre}`, body: "Prévu aujourd'hui" },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quand, channelId: CANAL },
    });
  } catch {
    /* ignoré */
  }
}

export async function annulerNotifTache(id: number) {
  try {
    await Notifications.cancelScheduledNotificationAsync(`tache-${id}`);
  } catch {
    /* ignoré */
  }
}
