// Stockage local (SQLite) : copie locale des pense-bêtes, listes et articles.
// Chaque ligne a un identifiant partagé (uid) et une date de modification (modifieLe) pour la synchronisation
// avec la base commune (Google Sheet). « sale = 1 » : modifiée ici, pas encore envoyée.
import * as SQLite from 'expo-sqlite';
import { Article, Element, Liste, ListeResume, Statut, TypeAjout } from './types';

const db = SQLite.openDatabaseSync('pensebete.db');

/** Identifiant partagé entre le téléphone, le PC et le Google Sheet */
export function nouvelUid(): string {
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return Date.now().toString(36) + '-' + hex() + hex() + hex();
}

function ajouterColonne(table: string, def: string) {
  try {
    db.execSync(`ALTER TABLE ${table} ADD COLUMN ${def}`);
  } catch {
    /* colonne déjà présente */
  }
}

export function initDb() {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS elements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      titre TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'inbox',
      eventId TEXT,
      jour TEXT,
      heure TEXT,
      dureeMin INTEGER NOT NULL DEFAULT 60,
      creeLe TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reglages (
      cle TEXT PRIMARY KEY,
      valeur TEXT
    );
    CREATE TABLE IF NOT EXISTS listes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      elementId INTEGER,
      creeLe TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      listeId INTEGER NOT NULL,
      texte TEXT NOT NULL,
      coche INTEGER NOT NULL DEFAULT 0,
      ordre INTEGER NOT NULL DEFAULT 0
    );
  `);
  // Migrations V1
  ajouterColonne('elements', 'repetition TEXT');
  db.execSync(`UPDATE elements SET type = 'tache' WHERE type IN ('idee', 'achat')`);

  // Migrations synchronisation (V2)
  for (const t of ['elements', 'listes', 'articles']) {
    ajouterColonne(t, 'uid TEXT');
    ajouterColonne(t, 'modifieLe INTEGER NOT NULL DEFAULT 0');
    ajouterColonne(t, 'supprime INTEGER NOT NULL DEFAULT 0');
    ajouterColonne(t, 'sale INTEGER NOT NULL DEFAULT 1');
  }
  // Les lignes existantes reçoivent un identifiant partagé (elles seront envoyées à la première synchro)
  for (const t of ['elements', 'listes', 'articles']) {
    const sansUid = db.getAllSync<{ id: number }>(`SELECT id FROM ${t} WHERE uid IS NULL`);
    const maintenant = Date.now();
    for (const r of sansUid) db.runSync(`UPDATE ${t} SET uid = ?, modifieLe = ?, sale = 1 WHERE id = ?`, nouvelUid(), maintenant, r.id);
  }
  db.execSync(`
    CREATE UNIQUE INDEX IF NOT EXISTS elements_uid ON elements(uid);
    CREATE UNIQUE INDEX IF NOT EXISTS listes_uid ON listes(uid);
    CREATE UNIQUE INDEX IF NOT EXISTS articles_uid ON articles(uid);
  `);
}

// La base est prête dès l'import (utile pour le widget et les notifications en arrière-plan)
initDb();

/** Prévenu après chaque modification locale (déclenche la synchronisation) */
let surModification: (() => void) | null = null;
export function quandModifie(f: () => void) {
  surModification = f;
}
function modifie() {
  surModification?.();
}

// ---------- Éléments ----------

const VIVANT = 'supprime = 0';

export function ajouter(type: TypeAjout, titre: string, note = '', statut: Statut = 'inbox'): number {
  const r = db.runSync(
    'INSERT INTO elements (uid, type, titre, note, statut, creeLe, modifieLe, sale) VALUES (?, ?, ?, ?, ?, ?, ?, 1)',
    nouvelUid(),
    type,
    titre.trim(),
    note.trim(),
    statut,
    new Date().toISOString(),
    Date.now()
  );
  modifie();
  return Number(r.lastInsertRowId);
}

export function lire(id: number): Element | null {
  return db.getFirstSync<Element>(`SELECT * FROM elements WHERE id = ? AND ${VIVANT}`, id);
}

export function parStatut(statut: Statut): Element[] {
  return db.getAllSync<Element>(`SELECT * FROM elements WHERE statut = ? AND ${VIVANT} ORDER BY creeLe`, statut);
}

export function compter(statut: Statut): number {
  const r = db.getFirstSync<{ n: number }>(`SELECT COUNT(*) AS n FROM elements WHERE statut = ? AND ${VIVANT}`, statut);
  return r?.n ?? 0;
}

/** Pense-bêtes loupés : tâches et rappels planifiés avant aujourd'hui, pas encore validés (hors répétés) */
export function enRetard(aujourdhui: string): Element[] {
  return db.getAllSync<Element>(
    `SELECT * FROM elements
     WHERE statut = 'planifie' AND type IN ('tache', 'rappel') AND repetition IS NULL AND jour < ? AND ${VIVANT}
     ORDER BY jour`,
    aujourdhui
  );
}

/** Éléments à afficher dans l'agenda (planifiés ou faits), répétés compris */
export function planifies(): Element[] {
  return db.getAllSync<Element>(
    `SELECT * FROM elements WHERE statut IN ('planifie', 'fait') AND jour IS NOT NULL AND ${VIVANT} ORDER BY jour, heure`
  );
}

/** Rendez-vous passés (non répétés) : rien à valider, on les range comme "faits" (localement seulement). */
export function archiverPasses(aujourdhui: string) {
  db.runSync(
    `UPDATE elements SET statut = 'fait'
     WHERE statut = 'planifie' AND type = 'rdv' AND repetition IS NULL AND jour < ? AND ${VIVANT}`,
    aujourdhui
  );
}

/** Éléments auxquels on peut rattacher une liste */
export function elementsRattachables(): Element[] {
  return db.getAllSync<Element>(
    `SELECT * FROM elements WHERE statut IN ('inbox', 'unjour', 'planifie') AND ${VIVANT}
     ORDER BY CASE statut WHEN 'planifie' THEN 0 WHEN 'inbox' THEN 1 ELSE 2 END, jour, creeLe DESC`
  );
}

export function modifier(id: number, champs: Partial<Omit<Element, 'id'>>) {
  const cles = Object.keys(champs) as (keyof typeof champs)[];
  if (cles.length === 0) return;
  const set = cles.map((c) => `${c} = ?`).join(', ');
  const valeurs = cles.map((c) => champs[c] as string | number | null);
  db.runSync(`UPDATE elements SET ${set}, modifieLe = ?, sale = 1 WHERE id = ?`, ...valeurs, Date.now(), id);
  modifie();
}

export function supprimer(id: number) {
  const maintenant = Date.now();
  db.runSync('UPDATE elements SET supprime = 1, modifieLe = ?, sale = 1 WHERE id = ?', maintenant, id);
  db.runSync('UPDATE listes SET elementId = NULL, modifieLe = ?, sale = 1 WHERE elementId = ?', maintenant, id);
  modifie();
}

// ---------- Réglages (propres à l'appareil, non synchronisés) ----------

export function reglage(cle: string): string | null {
  return db.getFirstSync<{ valeur: string }>('SELECT valeur FROM reglages WHERE cle = ?', cle)?.valeur ?? null;
}

export function enregistrerReglage(cle: string, valeur: string | null) {
  db.runSync('INSERT OR REPLACE INTO reglages (cle, valeur) VALUES (?, ?)', cle, valeur);
}

// ---------- Listes de courses ----------

export function listes(): ListeResume[] {
  return db.getAllSync<ListeResume>(
    `SELECT l.*,
       (SELECT COUNT(*) FROM articles a WHERE a.listeId = l.id AND a.supprime = 0) AS total,
       (SELECT COUNT(*) FROM articles a WHERE a.listeId = l.id AND a.coche = 1 AND a.supprime = 0) AS coches,
       e.titre AS titreElement
     FROM listes l LEFT JOIN elements e ON e.id = l.elementId AND e.supprime = 0
     WHERE l.supprime = 0
     ORDER BY l.creeLe DESC`
  );
}

export function lireListe(id: number): Liste | null {
  return db.getFirstSync<Liste>('SELECT * FROM listes WHERE id = ? AND supprime = 0', id);
}

export function listesDeElement(elementId: number): Liste[] {
  return db.getAllSync<Liste>('SELECT * FROM listes WHERE elementId = ? AND supprime = 0 ORDER BY creeLe', elementId);
}

export function creerListe(nom: string, elementId: number | null = null): number {
  const r = db.runSync(
    'INSERT INTO listes (uid, nom, elementId, creeLe, modifieLe, sale) VALUES (?, ?, ?, ?, ?, 1)',
    nouvelUid(),
    nom.trim() || 'Liste',
    elementId,
    new Date().toISOString(),
    Date.now()
  );
  modifie();
  return Number(r.lastInsertRowId);
}

export function modifierListe(id: number, champs: Partial<Pick<Liste, 'nom' | 'elementId'>>) {
  const maintenant = Date.now();
  if (champs.nom !== undefined)
    db.runSync('UPDATE listes SET nom = ?, modifieLe = ?, sale = 1 WHERE id = ?', champs.nom.trim() || 'Liste', maintenant, id);
  if (champs.elementId !== undefined)
    db.runSync('UPDATE listes SET elementId = ?, modifieLe = ?, sale = 1 WHERE id = ?', champs.elementId, maintenant, id);
  modifie();
}

export function supprimerListe(id: number) {
  const maintenant = Date.now();
  db.runSync('UPDATE articles SET supprime = 1, modifieLe = ?, sale = 1 WHERE listeId = ?', maintenant, id);
  db.runSync('UPDATE listes SET supprime = 1, modifieLe = ?, sale = 1 WHERE id = ?', maintenant, id);
  modifie();
}

export function articles(listeId: number): Article[] {
  return db.getAllSync<Article>('SELECT * FROM articles WHERE listeId = ? AND supprime = 0 ORDER BY coche, ordre, id', listeId);
}

export function ajouterArticle(listeId: number, texte: string) {
  const max = db.getFirstSync<{ m: number | null }>('SELECT MAX(ordre) AS m FROM articles WHERE listeId = ?', listeId);
  db.runSync(
    'INSERT INTO articles (uid, listeId, texte, ordre, modifieLe, sale) VALUES (?, ?, ?, ?, ?, 1)',
    nouvelUid(),
    listeId,
    texte.trim(),
    (max?.m ?? 0) + 1,
    Date.now()
  );
  modifie();
}

export function cocherArticle(id: number, coche: boolean) {
  db.runSync('UPDATE articles SET coche = ?, modifieLe = ?, sale = 1 WHERE id = ?', coche ? 1 : 0, Date.now(), id);
  modifie();
}

export function supprimerArticle(id: number) {
  db.runSync('UPDATE articles SET supprime = 1, modifieLe = ?, sale = 1 WHERE id = ?', Date.now(), id);
  modifie();
}

// ---------- Synchronisation (utilisé par sync.ts) ----------

export type LigneDistante = Record<string, string | number | null>;

/** Lignes modifiées ici et pas encore envoyées, au format de la base commune */
export function lignesAEnvoyer() {
  const elements = db.getAllSync<Element & { uid: string; modifieLe: number; supprime: number }>('SELECT * FROM elements WHERE sale = 1');
  const listes = db.getAllSync<{ uid: string; nom: string; creeLe: string; modifieLe: number; supprime: number; elementUid: string | null }>(
    `SELECT l.uid, l.nom, l.creeLe, l.modifieLe, l.supprime, e.uid AS elementUid
     FROM listes l LEFT JOIN elements e ON e.id = l.elementId WHERE l.sale = 1`
  );
  const articles = db.getAllSync<{ uid: string; texte: string; coche: number; ordre: number; modifieLe: number; supprime: number; listeUid: string }>(
    `SELECT a.uid, a.texte, a.coche, a.ordre, a.modifieLe, a.supprime, l.uid AS listeUid
     FROM articles a JOIN listes l ON l.id = a.listeId WHERE a.sale = 1`
  );
  return {
    elements: elements.map((e) => ({
      uid: e.uid,
      type: e.type,
      titre: e.titre,
      note: e.note,
      statut: e.statut,
      jour: e.jour ?? '',
      heure: e.heure ?? '',
      dureeMin: e.dureeMin,
      repetition: e.repetition ?? '',
      creeLe: e.creeLe,
      modifieLe: e.modifieLe,
      supprime: e.supprime,
    })),
    listes: listes.map((l) => ({ ...l, elementUid: l.elementUid ?? '' })),
    articles,
  };
}

/** Après un envoi réussi : les lignes non modifiées entre-temps ne sont plus « sales » */
export function marquerEnvoyees(envoi: { elements: { uid: string; modifieLe: number }[]; listes: { uid: string; modifieLe: number }[]; articles: { uid: string; modifieLe: number }[] }) {
  for (const [table, lignes] of [
    ['elements', envoi.elements],
    ['listes', envoi.listes],
    ['articles', envoi.articles],
  ] as const) {
    for (const l of lignes) db.runSync(`UPDATE ${table} SET sale = 0 WHERE uid = ? AND modifieLe = ?`, l.uid, l.modifieLe);
  }
}

const texte = (v: unknown) => (v === null || v === undefined ? '' : String(v));
const nombre = (v: unknown) => Number(v) || 0;
const ouNull = (v: unknown) => (v === null || v === undefined || v === '' ? null : String(v));

/** Applique les lignes reçues de la base commune (la plus récente gagne, sauf modification locale plus récente) */
export function appliquerRecues(recu: { elements?: LigneDistante[]; listes?: LigneDistante[]; articles?: LigneDistante[] }): boolean {
  let change = false;
  db.withTransactionSync(() => {
    for (const r of recu.elements ?? []) {
      const local = db.getFirstSync<{ id: number; modifieLe: number; sale: number }>('SELECT id, modifieLe, sale FROM elements WHERE uid = ?', texte(r.uid));
      if (local && local.modifieLe >= nombre(r.modifieLe)) continue;
      const valeurs = [
        texte(r.type) || 'tache',
        texte(r.titre),
        texte(r.note),
        texte(r.statut) || 'inbox',
        ouNull(r.jour),
        ouNull(r.heure),
        nombre(r.dureeMin) || 60,
        ouNull(r.repetition),
        texte(r.creeLe) || new Date().toISOString(),
        nombre(r.modifieLe),
        nombre(r.supprime),
      ];
      if (local) {
        db.runSync(
          `UPDATE elements SET type=?, titre=?, note=?, statut=?, jour=?, heure=?, dureeMin=?, repetition=?, creeLe=?, modifieLe=?, supprime=?, sale=0 WHERE id = ?`,
          ...valeurs,
          local.id
        );
      } else {
        db.runSync(
          `INSERT INTO elements (type, titre, note, statut, jour, heure, dureeMin, repetition, creeLe, modifieLe, supprime, uid, sale)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
          ...valeurs,
          texte(r.uid)
        );
      }
      change = true;
    }
    for (const r of recu.listes ?? []) {
      const local = db.getFirstSync<{ id: number; modifieLe: number }>('SELECT id, modifieLe FROM listes WHERE uid = ?', texte(r.uid));
      if (local && local.modifieLe >= nombre(r.modifieLe)) continue;
      const el = r.elementUid ? db.getFirstSync<{ id: number }>('SELECT id FROM elements WHERE uid = ?', texte(r.elementUid)) : null;
      const valeurs = [texte(r.nom) || 'Liste', el?.id ?? null, texte(r.creeLe) || new Date().toISOString(), nombre(r.modifieLe), nombre(r.supprime)];
      if (local) db.runSync('UPDATE listes SET nom=?, elementId=?, creeLe=?, modifieLe=?, supprime=?, sale=0 WHERE id = ?', ...valeurs, local.id);
      else db.runSync('INSERT INTO listes (nom, elementId, creeLe, modifieLe, supprime, uid, sale) VALUES (?, ?, ?, ?, ?, ?, 0)', ...valeurs, texte(r.uid));
      change = true;
    }
    for (const r of recu.articles ?? []) {
      const local = db.getFirstSync<{ id: number; modifieLe: number }>('SELECT id, modifieLe FROM articles WHERE uid = ?', texte(r.uid));
      if (local && local.modifieLe >= nombre(r.modifieLe)) continue;
      const liste = db.getFirstSync<{ id: number }>('SELECT id FROM listes WHERE uid = ?', texte(r.listeUid));
      if (!liste) continue;
      const valeurs = [liste.id, texte(r.texte), nombre(r.coche), nombre(r.ordre), nombre(r.modifieLe), nombre(r.supprime)];
      if (local) db.runSync('UPDATE articles SET listeId=?, texte=?, coche=?, ordre=?, modifieLe=?, supprime=?, sale=0 WHERE id = ?', ...valeurs, local.id);
      else db.runSync('INSERT INTO articles (listeId, texte, coche, ordre, modifieLe, supprime, uid, sale) VALUES (?, ?, ?, ?, ?, ?, ?, 0)', ...valeurs, texte(r.uid));
      change = true;
    }
  });
  return change;
}
