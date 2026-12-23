// Stockage local (SQLite) : pile à planifier, boîte à idées, listes de courses et suivi des éléments envoyés dans Calendar
import * as SQLite from 'expo-sqlite';
import { Article, Element, Liste, ListeResume, Statut, TypeAjout } from './types';

const db = SQLite.openDatabaseSync('pensebete.db');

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
  // Migrations de la V1
  try {
    db.execSync('ALTER TABLE elements ADD COLUMN repetition TEXT');
  } catch {
    /* colonne déjà présente */
  }
  // Les anciens types "idée" et "achat" deviennent des tâches
  db.execSync(`UPDATE elements SET type = 'tache' WHERE type IN ('idee', 'achat')`);
}

// La base est prête dès l'import (utile pour le widget et les notifications en arrière-plan)
initDb();

// ---------- Éléments ----------

export function ajouter(type: TypeAjout, titre: string, note = '', statut: Statut = 'inbox'): number {
  const r = db.runSync(
    'INSERT INTO elements (type, titre, note, statut, creeLe) VALUES (?, ?, ?, ?, ?)',
    type,
    titre.trim(),
    note.trim(),
    statut,
    new Date().toISOString()
  );
  return Number(r.lastInsertRowId);
}

export function lire(id: number): Element | null {
  return db.getFirstSync<Element>('SELECT * FROM elements WHERE id = ?', id);
}

export function parStatut(statut: Statut): Element[] {
  return db.getAllSync<Element>('SELECT * FROM elements WHERE statut = ? ORDER BY creeLe', statut);
}

export function compter(statut: Statut): number {
  const r = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM elements WHERE statut = ?', statut);
  return r?.n ?? 0;
}

/** Pense-bêtes loupés : tâches et rappels planifiés avant aujourd'hui, pas encore validés (hors répétés) */
export function enRetard(aujourdhui: string): Element[] {
  return db.getAllSync<Element>(
    `SELECT * FROM elements
     WHERE statut = 'planifie' AND type IN ('tache', 'rappel') AND repetition IS NULL AND jour < ?
     ORDER BY jour`,
    aujourdhui
  );
}

/** Rendez-vous passés (non répétés) : rien à valider, on les range comme "faits". */
export function archiverPasses(aujourdhui: string) {
  db.runSync(
    `UPDATE elements SET statut = 'fait'
     WHERE statut = 'planifie' AND type = 'rdv' AND repetition IS NULL AND jour < ?`,
    aujourdhui
  );
}

/** Éléments auxquels on peut rattacher une liste */
export function elementsRattachables(): Element[] {
  return db.getAllSync<Element>(
    `SELECT * FROM elements WHERE statut IN ('inbox', 'unjour', 'planifie')
     ORDER BY CASE statut WHEN 'planifie' THEN 0 WHEN 'inbox' THEN 1 ELSE 2 END, jour, creeLe DESC`
  );
}

/** Élément Pense-bête correspondant à un événement de l'agenda (null si l'événement a été créé ailleurs) */
export function elementParEventId(eventId: string): Element | null {
  return db.getFirstSync<Element>('SELECT * FROM elements WHERE eventId = ? ORDER BY id DESC', eventId);
}

export function modifier(id: number, champs: Partial<Omit<Element, 'id'>>) {
  const cles = Object.keys(champs) as (keyof typeof champs)[];
  if (cles.length === 0) return;
  const set = cles.map((c) => `${c} = ?`).join(', ');
  const valeurs = cles.map((c) => champs[c] as string | number | null);
  db.runSync(`UPDATE elements SET ${set} WHERE id = ?`, ...valeurs, id);
}

export function supprimer(id: number) {
  db.runSync('DELETE FROM elements WHERE id = ?', id);
  db.runSync('UPDATE listes SET elementId = NULL WHERE elementId = ?', id);
}

// ---------- Réglages ----------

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
       (SELECT COUNT(*) FROM articles a WHERE a.listeId = l.id) AS total,
       (SELECT COUNT(*) FROM articles a WHERE a.listeId = l.id AND a.coche = 1) AS coches,
       e.titre AS titreElement
     FROM listes l LEFT JOIN elements e ON e.id = l.elementId
     ORDER BY l.creeLe DESC`
  );
}

export function lireListe(id: number): Liste | null {
  return db.getFirstSync<Liste>('SELECT * FROM listes WHERE id = ?', id);
}

export function listesDeElement(elementId: number): Liste[] {
  return db.getAllSync<Liste>('SELECT * FROM listes WHERE elementId = ? ORDER BY creeLe', elementId);
}

export function creerListe(nom: string, elementId: number | null = null): number {
  const r = db.runSync(
    'INSERT INTO listes (nom, elementId, creeLe) VALUES (?, ?, ?)',
    nom.trim() || 'Liste',
    elementId,
    new Date().toISOString()
  );
  return Number(r.lastInsertRowId);
}

export function modifierListe(id: number, champs: Partial<Pick<Liste, 'nom' | 'elementId'>>) {
  if (champs.nom !== undefined) db.runSync('UPDATE listes SET nom = ? WHERE id = ?', champs.nom.trim() || 'Liste', id);
  if (champs.elementId !== undefined) db.runSync('UPDATE listes SET elementId = ? WHERE id = ?', champs.elementId, id);
}

export function supprimerListe(id: number) {
  db.runSync('DELETE FROM articles WHERE listeId = ?', id);
  db.runSync('DELETE FROM listes WHERE id = ?', id);
}

export function articles(listeId: number): Article[] {
  return db.getAllSync<Article>('SELECT * FROM articles WHERE listeId = ? ORDER BY coche, ordre, id', listeId);
}

export function ajouterArticle(listeId: number, texte: string) {
  const max = db.getFirstSync<{ m: number | null }>('SELECT MAX(ordre) AS m FROM articles WHERE listeId = ?', listeId);
  db.runSync('INSERT INTO articles (listeId, texte, ordre) VALUES (?, ?, ?)', listeId, texte.trim(), (max?.m ?? 0) + 1);
}

export function cocherArticle(id: number, coche: boolean) {
  db.runSync('UPDATE articles SET coche = ? WHERE id = ?', coche ? 1 : 0, id);
}

export function supprimerArticle(id: number) {
  db.runSync('DELETE FROM articles WHERE id = ?', id);
}
