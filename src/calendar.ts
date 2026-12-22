// Lien avec Google Calendar via l'agenda Android (expo-calendar, API "next" du SDK 58)
import * as Calendar from 'expo-calendar';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking } from 'react-native';
import * as db from './db';
import { cleJour, depuisCle, Heure, lireHeure, texteHeure } from './dates';
import { CleAgenda, Element, infoType, Repetition } from './types';
import { annulerNotif, programmerNotif } from './notifications';

export interface InfoAgenda {
  id: string;
  titre: string;
  compte: string;
  couleur: string;
  principal: boolean;
  /** Agenda d'un compte Google (synchronisé, visible dans Google Agenda) */
  google: boolean;
}

export interface Planif {
  jour: Date;
  heure: Heure | null; // null = journée entière
  dureeMin: number;
}

export interface EvenementAffiche {
  id: string;
  titre: string;
  debut: Date;
  journee: boolean;
  couleur: string;
  /** Agenda Pense-bête d'origine (tâches / rappels / rendez-vous) */
  cle: CleAgenda | null;
  evt: Calendar.ExpoCalendarEvent;
}

const FUSEAU = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris';

export async function demanderPermission(): Promise<boolean> {
  const actuel = await Calendar.getCalendarPermissions();
  if (actuel.granted) return true;
  const r = await Calendar.requestCalendarPermissions();
  return r.granted;
}

export async function listerAgendas(): Promise<InfoAgenda[]> {
  const tous = await Calendar.getCalendars();
  return tous
    .filter((c) => c.allowsModifications)
    .map((c) => ({
      id: c.id,
      titre: c.title,
      compte: c.source?.name ?? '',
      couleur: c.color ?? '#999',
      principal: !!c.isPrimary,
      google: c.source?.type === 'com.google',
    }))
    .sort((a, b) => Number(b.google) - Number(a.google) || a.compte.localeCompare(b.compte) || Number(b.principal) - Number(a.principal) || a.titre.localeCompare(b.titre));
}

export function agendaConfigure(cle: CleAgenda): string | null {
  return db.reglage(`agenda_${cle}`);
}

export function agendasOk(): boolean {
  return (['tache', 'rappel', 'rdv'] as CleAgenda[]).every((c) => !!agendaConfigure(c));
}

/** Dates de début/fin + fuseau à donner à Calendar */
function bornes(p: Planif) {
  if (!p.heure) {
    // Journée entière : Android exige minuit UTC et le fuseau UTC
    const debut = new Date(Date.UTC(p.jour.getFullYear(), p.jour.getMonth(), p.jour.getDate()));
    const fin = new Date(debut.getTime() + 86400000);
    return { startDate: debut, endDate: fin, allDay: true, timeZone: 'UTC' };
  }
  const debut = new Date(p.jour.getFullYear(), p.jour.getMonth(), p.jour.getDate(), p.heure.h, p.heure.m);
  const fin = new Date(debut.getTime() + p.dureeMin * 60000);
  return { startDate: debut, endDate: fin, allDay: false, timeZone: FUSEAU };
}

/**
 * Aucune alerte Google sur les événements créés par Pense-bête :
 * c'est Pense-bête seul qui notifie (voir notifications.ts), pour éviter les doublons
 * entre Pense-bête, Google Agenda et l'Agenda Samsung.
 */
function alarmes(_el: Element, _p: Planif): Calendar.Alarm[] {
  return [];
}

const FREQUENCES: Record<Repetition, Calendar.Frequency> = {
  semaine: Calendar.Frequency.WEEKLY,
  mois: Calendar.Frequency.MONTHLY,
  annee: Calendar.Frequency.YEARLY,
};

/** Description de l'événement : détail + listes rattachées */
export function notesPour(el: Element): string {
  const morceaux: string[] = [];
  if (el.note) morceaux.push(el.note);
  for (const l of db.listesDeElement(el.id)) {
    const lignes = db.articles(l.id).map((a) => `${a.coche ? '☑' : '☐'} ${a.texte}`);
    morceaux.push(`🛒 ${l.nom}\n${lignes.length ? lignes.join('\n') : '(vide)'}`);
  }
  morceaux.push('— Pense-bête');
  return morceaux.join('\n\n');
}

/** Met à jour la description dans Google Calendar (après modification d'une liste) */
export async function majNotesEvenement(elementId: number | null) {
  if (!elementId) return;
  const el = db.lire(elementId);
  if (!el || el.statut !== 'planifie') return;
  const evt = await evenement(el);
  if (evt) await evt.update({ notes: notesPour(el) });
}

/** Crée l'événement dans Google Calendar et met à jour l'élément local */
export async function planifier(el: Element, p: Planif): Promise<void> {
  const calId = agendaConfigure(infoType(el.type).agenda);
  if (!calId) throw new Error("Aucun agenda choisi pour ce type. Va dans les réglages.");
  const agenda = await Calendar.ExpoCalendar.get(calId);
  const evt = await agenda.createEvent({
    title: el.titre,
    notes: notesPour(el),
    alarms: alarmes(el, p),
    ...(el.repetition ? { recurrenceRule: { frequency: FREQUENCES[el.repetition] } } : {}),
    ...bornes(p),
  });
  db.modifier(el.id, {
    statut: 'planifie',
    eventId: evt.id,
    jour: cleJour(p.jour),
    heure: p.heure ? texteHeure(p.heure) : null,
    dureeMin: p.dureeMin,
  });
  await programmerNotif(el, p);
}

async function evenement(el: Element): Promise<Calendar.ExpoCalendarEvent | null> {
  if (!el.eventId) return null;
  try {
    return await Calendar.ExpoCalendarEvent.get(el.eventId);
  } catch {
    return null;
  }
}

export async function marquerFait(el: Element) {
  const evt = await evenement(el);
  if (evt && !evt.title.startsWith('✅')) await evt.update({ title: `✅ ${evt.title}` });
  db.modifier(el.id, { statut: 'fait' });
  await annulerNotif(el.id);
}

export async function reporter(el: Element, p: Planif) {
  const evt = await evenement(el);
  if (!evt) {
    // L'événement a disparu de l'agenda : on le recrée
    await planifier(el, p);
    return;
  }
  await evt.update({ ...bornes(p), alarms: alarmes(el, p) });
  db.modifier(el.id, { jour: cleJour(p.jour), heure: p.heure ? texteHeure(p.heure) : null, dureeMin: p.dureeMin });
  await annulerNotif(el.id);
  await programmerNotif(el, p);
}

/** Retire de l'agenda et remet dans la pile à planifier ou dans la boîte à idées */
export async function retirerDeLAgenda(el: Element, statut: 'inbox' | 'unjour') {
  const evt = await evenement(el);
  if (evt) await evt.delete();
  await annulerNotif(el.id);
  db.modifier(el.id, { statut, eventId: null, jour: null, heure: null, repetition: null });
}

export async function abandonner(el: Element) {
  const evt = await evenement(el);
  if (evt) await evt.delete();
  db.modifier(el.id, { statut: 'abandonne' });
  await annulerNotif(el.id);
}

/**
 * Vérifie ce que l'utilisateur a pu changer directement dans Google Calendar :
 * - événement supprimé → abandonné
 * - titre commençant par ✅ → fait
 * - date déplacée → on reprend la nouvelle date
 * Renvoie true si l'élément est toujours "planifié".
 */
export async function synchroniser(el: Element): Promise<boolean> {
  const evt = await evenement(el);
  if (!evt) {
    db.modifier(el.id, { statut: 'abandonne' });
    await annulerNotif(el.id);
    return false;
  }
  if (evt.title.startsWith('✅')) {
    db.modifier(el.id, { statut: 'fait' });
    await annulerNotif(el.id);
    return false;
  }
  const debut = new Date(evt.startDate);
  const jour = evt.allDay ? new Date(debut.getUTCFullYear(), debut.getUTCMonth(), debut.getUTCDate()) : debut;
  const nouveauJour = cleJour(jour);
  if (nouveauJour !== el.jour) db.modifier(el.id, { jour: nouveauJour });
  return true;
}

export function planifActuelle(el: Element): Planif | null {
  if (!el.jour) return null;
  return { jour: depuisCle(el.jour), heure: lireHeure(el.heure), dureeMin: el.dureeMin };
}

/** Événements à venir dans les 3 agendas de l'appli */
/** Événements des 3 agendas de l'appli entre deux dates (début inclus, fin exclue) */
export async function evenementsEntre(debut: Date, fin: Date): Promise<EvenementAffiche[]> {
  const cles = ['tache', 'rappel', 'rdv'] as CleAgenda[];
  const cleDe = new Map<string, CleAgenda>();
  for (const k of cles) {
    const id = agendaConfigure(k);
    if (id && !cleDe.has(id)) cleDe.set(id, k);
  }
  if (cleDe.size === 0) return [];
  const couleurs = new Map<string, string>();
  for (const id of cleDe.keys()) {
    try {
      const a = await Calendar.ExpoCalendar.get(id);
      couleurs.set(id, a.color ?? '#999');
    } catch {
      /* agenda supprimé */
    }
  }
  if (couleurs.size === 0) return [];
  const evts = await Calendar.listEvents([...couleurs.keys()], debut, fin);
  return evts
    .map((e) => {
      const d = new Date(e.startDate);
      return {
        id: `${e.instanceId ?? e.id}-${d.getTime()}`,
        titre: e.title,
        // Journée entière : la date est à minuit UTC, on la ramène au jour local
        debut: e.allDay ? new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : d,
        journee: e.allDay,
        couleur: couleurs.get(e.calendarId) ?? '#999',
        cle: cleDe.get(e.calendarId) ?? null,
        evt: e,
      };
    })
    .sort((a, b) => a.debut.getTime() - b.debut.getTime() || Number(b.journee) - Number(a.journee));
}

/**
 * Ouvre un événement dans Google Agenda.
 * Google Agenda a besoin des heures de début/fin en plus de l'identifiant,
 * sinon il répond « L'événement demandé est introuvable ».
 */
export async function ouvrirEvenement(e: EvenementAffiche) {
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: `content://com.android.calendar/events/${e.evt.id}`,
      extra: {
        beginTime: new Date(e.evt.startDate).getTime(),
        endTime: new Date(e.evt.endDate).getTime(),
      },
    });
  } catch {
    await ouvrirGoogleAgenda(e.debut);
  }
}

export async function ouvrirGoogleAgenda(date = new Date()) {
  try {
    await Linking.openURL(`content://com.android.calendar/time/${date.getTime()}`);
  } catch {
    /* pas d'appli agenda */
  }
}
