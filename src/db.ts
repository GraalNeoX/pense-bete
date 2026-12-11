// Stockage local (SQLite) : pile à planifier, boîte à idées et suivi des éléments envoyés dans Calendar
import * as SQLite from 'expo-sqlite';
import { Element, Statut, TypeAjout } from './types';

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
  `);
}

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

/** Tâches (et idées/achats datés) planifiées avant aujourd'hui et pas encore faites. */
export function enRetard(aujourdhui: string): Element[] {
  return db.getAllSync<Element>(
    `SELECT * FROM elements
     WHERE statut = 'planifie' AND type IN ('tache', 'idee', 'achat') AND jour < ?
     ORDER BY jour`,
    aujourdhui
  );
}

/** Rappels et rendez-vous passés : rien à faire, on les range comme "faits". */
export function archiverPasses(aujourdhui: string) {
  db.runSync(
    `UPDATE elements SET statut = 'fait'
     WHERE statut = 'planifie' AND type IN ('rappel', 'rdv') AND jour < ?`,
    aujourdhui
  );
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
}

export function reglage(cle: string): string | null {
  return db.getFirstSync<{ valeur: string }>('SELECT valeur FROM reglages WHERE cle = ?', cle)?.valeur ?? null;
}

export function enregistrerReglage(cle: string, valeur: string | null) {
  db.runSync('INSERT OR REPLACE INTO reglages (cle, valeur) VALUES (?, ?)', cle, valeur);
}
