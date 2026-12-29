// Outils de dates : choix rapides, formatage en français et détection simple dans le texte

export interface Heure {
  h: number;
  m: number;
}

export function cleJour(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const jj = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${jj}`;
}

export function depuisCle(cle: string): Date {
  const [a, m, j] = cle.split('-').map(Number);
  return new Date(a, m - 1, j);
}

export function debutJour(d = new Date()): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function plusJours(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function texteHeure(h: Heure): string {
  return `${String(h.h).padStart(2, '0')}:${String(h.m).padStart(2, '0')}`;
}

export function lireHeure(s: string | null): Heure | null {
  if (!s) return null;
  const [h, m] = s.split(':').map(Number);
  return { h, m };
}

// --- Choix rapides ---

export interface ChoixRapide {
  libelle: string;
  jour: Date;
}

export function choixRapides(): ChoixRapide[] {
  const auj = debutJour();
  const jsem = auj.getDay(); // 0 = dimanche … 6 = samedi
  // Ce week-end : samedi qui vient (ou aujourd'hui si on est déjà le week-end)
  const weekend = jsem === 6 || jsem === 0 ? auj : plusJours(auj, 6 - jsem);
  // Semaine prochaine : lundi prochain
  const lundi = plusJours(auj, ((8 - jsem) % 7) || 7);
  return [
    { libelle: "Aujourd'hui", jour: auj },
    { libelle: 'Demain', jour: plusJours(auj, 1) },
    { libelle: 'Après-demain', jour: plusJours(auj, 2) },
    { libelle: 'Ce week-end', jour: weekend },
    { libelle: 'Sem. prochaine', jour: lundi },
  ];
}

// --- Formatage ---

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function formatJour(d: Date): string {
  const auj = debutJour();
  const diff = Math.round((debutJour(d).getTime() - auj.getTime()) / 86400000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return 'Demain';
  if (diff === -1) return 'Hier';
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

export function formatJourHeure(jour: Date, heure: Heure | null): string {
  return heure ? `${formatJour(jour)} à ${texteHeure(heure)}` : formatJour(jour);
}

// --- Détection dans le texte ("demain", "jeudi", "le 14", "à 10h30"…) ---

export interface Suggestion {
  jour: Date | null;
  heure: Heure | null;
}

function sansAccents(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function analyserTexte(texte: string): Suggestion | null {
  const t = sansAccents(texte);
  const auj = debutJour();
  let jour: Date | null = null;
  let heure: Heure | null = null;

  if (/\bapres[- ]demain\b/.test(t)) jour = plusJours(auj, 2);
  else if (/\bdemain\b/.test(t)) jour = plusJours(auj, 1);
  else if (/\baujourd'?hui\b|\bce soir\b|\bce matin\b|\bcet apres[- ]midi\b/.test(t)) jour = auj;
  else {
    const nomsJours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
    const idx = nomsJours.findIndex((n) => new RegExp(`\\b${n}\\b`).test(t));
    if (idx >= 0) {
      const ecart = (idx - auj.getDay() + 7) % 7 || 7; // prochain jour de ce nom (jamais aujourd'hui)
      jour = plusJours(auj, ecart);
    }
  }

  if (!jour) {
    // "14/12", "14/12/2027" ou "le 14"
    const dm = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    const le = t.match(/\ble (\d{1,2})\b(?!\s*h)/);
    if (dm) {
      const j = Number(dm[1]);
      const m = Number(dm[2]) - 1;
      let a = dm[3] ? Number(dm[3]) : auj.getFullYear();
      if (a < 100) a += 2000;
      let d = new Date(a, m, j);
      if (!dm[3] && d < auj) d = new Date(a + 1, m, j);
      if (d.getDate() === j) jour = d;
    } else if (le) {
      const j = Number(le[1]);
      if (j >= 1 && j <= 31) {
        let d = new Date(auj.getFullYear(), auj.getMonth(), j);
        if (d < auj) d = new Date(auj.getFullYear(), auj.getMonth() + 1, j);
        if (d.getDate() === j) jour = d;
      }
    }
  }

  // Heure : "10h", "10h30", "10:30", "à 9 h"
  const h = t.match(/\b(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b/);
  if (h) {
    const hh = Number(h[1]);
    const mm = h[2] ? Number(h[2]) : 0;
    if (hh < 24 && mm < 60) heure = { h: hh, m: mm };
  } else if (/\bce soir\b/.test(t)) heure = { h: 20, m: 0 };
  else if (/\bmidi\b/.test(t)) heure = { h: 12, m: 0 };

  if (!jour && !heure) return null;
  if (!jour && heure) jour = auj; // une heure seule = aujourd'hui
  return { jour, heure };
}

// --- Détection du type d'après le texte ---

/** « dentiste jeudi 10h » → rendez-vous ; « penser à appeler maman » → rappel ; sinon null */
export function detecterType(texte: string): 'rdv' | 'rappel' | null {
  const t = sansAccents(texte);
  if (/\b(rdv|rendez[- ]vous|dentiste|medecin|docteur|kine|ophtalmo|orthodontiste|pediatre|veto|veterinaire|coiffeur|reunion|entretien|consultation)\b/.test(t))
    return 'rdv';
  if (/\b(rappel|rappeler|rappelle[- ]moi|penser a|pense a|ne pas oublier|n'oublie pas|oublie pas)\b/.test(t)) return 'rappel';
  return null;
}
