// Planification des pense-bêtes.
// Depuis la V2, le téléphone n'écrit plus directement dans Google Calendar : il modifie sa copie locale,
// la synchronisation envoie le changement à la base commune, et c'est la base qui crée / modifie / supprime
// l'événement Google. Les notifications restent gérées ici, sur le téléphone.
import { Linking } from 'react-native';
import * as db from './db';
import { cleJour, depuisCle, Heure, lireHeure, plusJours, texteHeure } from './dates';
import { annulerNotif, programmerNotif } from './notifications';
import * as sync from './sync';
import { CleAgenda, Element, infoType } from './types';

export interface Planif {
  jour: Date;
  heure: Heure | null; // null = journée entière
  dureeMin: number;
}

/** Un pense-bête tel qu'affiché dans l'agenda de l'accueil (une occurrence pour les éléments répétés) */
export interface EvenementAffiche {
  id: string;
  elementId: number;
  titre: string;
  debut: Date;
  journee: boolean;
  couleur: string;
  cle: CleAgenda | null;
  fait: boolean;
}

export interface InfoAgenda {
  id: string;
  nom: string;
  couleur: string;
}

const champsPlanif = (p: Planif) => ({
  jour: cleJour(p.jour),
  heure: p.heure ? texteHeure(p.heure) : null,
  dureeMin: p.dureeMin,
});

// ---------- Actions (immédiates dans l'appli, envoyées ensuite à la base) ----------

export async function planifier(el: Element, p: Planif): Promise<void> {
  db.modifier(el.id, { statut: 'planifie', ...champsPlanif(p) });
  const frais = db.lire(el.id);
  if (frais) programmerNotif(frais, p).catch(() => {});
}

export async function marquerFait(el: Element) {
  db.modifier(el.id, { statut: 'fait' });
  annulerNotif(el.id).catch(() => {});
}

export async function reporter(el: Element, p: Planif) {
  db.modifier(el.id, champsPlanif(p));
  const frais = db.lire(el.id);
  await annulerNotif(el.id).catch(() => {});
  if (frais && frais.statut === 'planifie') programmerNotif(frais, p).catch(() => {});
}

/** Retire de l'agenda et remet dans la pile à planifier ou dans la boîte à idées */
export async function retirerDeLAgenda(el: Element, statut: 'inbox' | 'unjour') {
  db.modifier(el.id, { statut, jour: null, heure: null, repetition: null });
  annulerNotif(el.id).catch(() => {});
}

export async function abandonner(el: Element) {
  db.modifier(el.id, { statut: 'abandonne' });
  annulerNotif(el.id).catch(() => {});
}

export async function renommer(el: Element, titre: string, note: string) {
  db.modifier(el.id, { titre: titre.trim() || el.titre, note: note.trim() });
}

/** Une liste a changé : la base mettra à jour la description de l'événement à la prochaine synchro */
export async function majNotesEvenement(_elementId: number | null) {
  sync.planifierSync();
}

export function planifActuelle(el: Element): Planif | null {
  if (!el.jour) return null;
  return { jour: depuisCle(el.jour), heure: lireHeure(el.heure), dureeMin: el.dureeMin };
}

// ---------- Affichage de l'agenda (depuis les données locales) ----------

/** Dates d'un élément (et de ses répétitions) entre deux jours */
function occurrences(el: Element, debut: Date, fin: Date): Date[] {
  if (!el.jour) return [];
  const d0 = depuisCle(el.jour);
  if (!el.repetition) return d0 >= debut && d0 < fin ? [d0] : [];
  const res: Date[] = [];
  if (el.repetition === 'semaine') {
    let d = new Date(d0);
    if (d < debut) d = plusJours(d0, Math.ceil((debut.getTime() - d0.getTime()) / (7 * 86400000)) * 7);
    for (; d < fin; d = plusJours(d, 7)) if (d >= d0) res.push(new Date(d));
  } else {
    // mois / année : même numéro de jour
    for (let d = new Date(debut); d < fin; d = plusJours(d, 1)) {
      if (d < d0 || d.getDate() !== d0.getDate()) continue;
      if (el.repetition === 'annee' && d.getMonth() !== d0.getMonth()) continue;
      res.push(new Date(d));
    }
  }
  return res;
}

export async function evenementsEntre(debut: Date, fin: Date): Promise<EvenementAffiche[]> {
  const res: EvenementAffiche[] = [];
  for (const el of db.planifies()) {
    const info = infoType(el.type);
    const fait = el.statut === 'fait' && el.type !== 'rdv';
    const h = lireHeure(el.heure);
    for (const jour of occurrences(el, debut, fin)) {
      const d = h ? new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), h.h, h.m) : jour;
      res.push({
        id: `${el.id}-${cleJour(jour)}`,
        elementId: el.id,
        titre: (fait ? '✅ ' : '') + el.titre,
        debut: d,
        journee: !h,
        couleur: info.couleur,
        cle: info.agenda,
        fait,
      });
    }
  }
  return res.sort((a, b) => Number(b.journee) - Number(a.journee) || a.debut.getTime() - b.debut.getTime()).sort(
    (a, b) => cleJour(a.debut).localeCompare(cleJour(b.debut))
  );
}

// ---------- Agendas Google (choisis dans la base commune) ----------

export async function listerAgendas(): Promise<{ agendas: InfoAgenda[]; choix: Record<CleAgenda, string> }> {
  return sync.appeler('agendas');
}

export async function choisirAgendas(choix: Record<CleAgenda, string>) {
  return sync.appeler('choisirAgendas', { agendas: choix });
}

// ---------- Ouvrir Google Agenda ----------

export async function ouvrirGoogleAgenda(date = new Date()) {
  try {
    await Linking.openURL(`content://com.android.calendar/time/${date.getTime()}`);
  } catch {
    /* pas d'appli agenda */
  }
}

export async function ouvrirEvenement(e: EvenementAffiche) {
  await ouvrirGoogleAgenda(e.debut);
}
