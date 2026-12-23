/**
 * Pense-bête — base commune (Google Sheet + Apps Script)
 *
 * Rôle :
 *  - stocker les pense-bêtes, listes et articles dans le Google Sheet ;
 *  - synchroniser le téléphone et le PC (chacun envoie ses changements et reçoit ceux des autres) ;
 *  - créer / modifier / supprimer les événements dans Google Calendar (un seul endroit le fait : ici).
 *
 * Installation : voir le guide (fonction installer(), puis déploiement en application web).
 */

// ----------------------------------------------------------------------------------------------
// Structure du Google Sheet
// ----------------------------------------------------------------------------------------------

var COLONNES = {
  Elements: ['uid', 'type', 'titre', 'note', 'statut', 'jour', 'heure', 'dureeMin', 'repetition', 'creeLe', 'modifieLe', 'supprime', 'gEventId', 'gSerie', 'recuLe'],
  Listes: ['uid', 'nom', 'elementUid', 'creeLe', 'modifieLe', 'supprime', 'recuLe'],
  Articles: ['uid', 'listeUid', 'texte', 'coche', 'ordre', 'modifieLe', 'supprime', 'recuLe'],
  Reglages: ['cle', 'valeur'],
};

/**
 * Colonnes gérées uniquement ici (jamais écrasées par le téléphone ou le PC).
 * recuLe = heure (du serveur) de la dernière modification enregistrée ici : c'est elle qui sert à savoir
 * quoi renvoyer aux appareils, pour ne pas dépendre de l'horloge du téléphone ou du PC.
 */
var CHAMPS_SERVEUR = ['gEventId', 'gSerie', 'recuLe'];

var NOMS_AGENDAS = { tache: /t[aâ]che/i, rappel: /rappel/i, rdv: /rendez|rdv/i };
var FUSEAU = 'Europe/Paris';

// ----------------------------------------------------------------------------------------------
// Installation (à lancer une fois depuis l'éditeur)
// ----------------------------------------------------------------------------------------------

function installer() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(COLONNES).forEach(function (nom) {
    var f = ss.getSheetByName(nom) || ss.insertSheet(nom);
    f.getRange(1, 1, 1, COLONNES[nom].length).setValues([COLONNES[nom]]).setFontWeight('bold');
    f.setFrozenRows(1);
  });
  var defaut = ss.getSheetByName('Feuille 1') || ss.getSheetByName('Sheet1');
  if (defaut && ss.getSheets().length > 1) ss.deleteSheet(defaut);

  // Clé secrète partagée par le téléphone et le PC
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CLE')) props.setProperty('CLE', Utilities.getUuid().replace(/-/g, ''));

  // Agendas Google : on retient « Tâches », « Rappels », « Rendez-vous » s'ils existent
  var reglages = lireReglages_();
  var agendas = CalendarApp.getAllOwnedCalendars();
  Object.keys(NOMS_AGENDAS).forEach(function (k) {
    if (reglages['agenda_' + k]) return;
    var trouve = agendas.filter(function (a) { return NOMS_AGENDAS[k].test(a.getName()); })[0];
    var choix = trouve || CalendarApp.getDefaultCalendar();
    ecrireReglage_('agenda_' + k, choix.getId());
  });

  Logger.log('Installation terminée. Étape suivante : Déployer > Nouveau déploiement > Application Web.');
}

/**
 * Adresse publique de l'application web (se termine par /exec).
 * Google renvoie parfois l'adresse de test (/dev), utilisable seulement par toi une fois connecté :
 * on prend donc en priorité l'adresse enregistrée dans l'onglet Reglages (ligne « url_application »).
 */
function urlApplication_() {
  var enregistree = lireReglages_().url_application;
  if (enregistree) return String(enregistree).trim();
  return ScriptApp.getService().getUrl();
}

/** À lancer après le déploiement : écrit les liens de connexion dans l'onglet « Connexion » */
function liensDeConnexion() {
  var url = urlApplication_();
  if (!url) throw new Error("Déploie d'abord le script en application Web, puis relance cette fonction.");
  if (/\/dev$/.test(url)) {
    throw new Error(
      "L'adresse trouvée est celle de test (/dev). Copie l'adresse de l'application Web (Déployer > Gérer les déploiements, elle se termine par /exec) " +
        "et colle-la dans l'onglet Reglages, colonne valeur, sur une ligne dont la clé est url_application. Puis relance liensDeConnexion."
    );
  }
  var cle = PropertiesService.getScriptProperties().getProperty('CLE');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var f = ss.getSheetByName('Connexion') || ss.insertSheet('Connexion', 0);
  f.clear();
  var lien = url + '?page=connexion&cle=' + cle;
  f.getRange('A1').setValue('🔗 Lien de connexion (à ouvrir sur le téléphone, puis sur le PC) :').setFontWeight('bold');
  f.getRange('A2').setFormula('=HYPERLINK("' + lien + '"; "Ouvrir la page de connexion Pense-bête")');
  f.getRange('A4').setValue('⚠️ Ne partage pas ce lien : il donne accès à tes pense-bêtes.');
  f.setColumnWidth(1, 520);
  Logger.log('Lien de connexion : ' + lien);
}

/**
 * Réparation : remet en « planifié » les éléments passés en « abandonné » à tort par la première version
 * (événements cherchés seulement dans l'agenda principal). Seuls ceux dont l'événement Pense-bête existe
 * encore dans Google Agenda sont remis en place (ceux vraiment abandonnés n'ont plus d'événement).
 */
function reparerAbandons() {
  var tables = { Elements: lireTable_('Elements'), Listes: lireTable_('Listes'), Articles: lireTable_('Articles') };
  var reglages = lireReglages_();
  var repares = [];
  tables.Elements.lignes.forEach(function (el) {
    if (el.statut !== 'abandonne' || !el.jour || Number(el.supprime)) return;
    el.statut = 'planifie';
    el.gEventId = '';
    var evt = null;
    try {
      evt = adopter_(el, reglages);
    } catch (e) {
      console.error(el.titre + ' : ' + e);
    }
    if (!evt) {
      el.statut = 'abandonne'; // vraiment abandonné : on n'y touche pas
      return;
    }
    el.modifieLe = Date.now();
    el.recuLe = el.modifieLe;
    repares.push(el.titre);
  });
  ecrireTable_('Elements', tables.Elements);
  Logger.log(repares.length ? 'Remis en place : ' + repares.join(' | ') : 'Rien à réparer.');
}

/**
 * Change la clé secrète (si le lien de connexion a été partagé par erreur).
 * Ensuite : relancer liensDeConnexion, puis reconnecter le téléphone et le PC avec le nouveau lien.
 */
function nouvelleCle() {
  PropertiesService.getScriptProperties().setProperty('CLE', Utilities.getUuid().replace(/-/g, ''));
  Logger.log('Nouvelle clé créée. Relance maintenant liensDeConnexion, puis reconnecte le téléphone et le PC.');
}

// ----------------------------------------------------------------------------------------------
// Point d'entrée web
// ----------------------------------------------------------------------------------------------

/** Page de connexion : boutons pour relier le téléphone et le PC */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.page !== 'connexion' || p.cle !== PropertiesService.getScriptProperties().getProperty('CLE')) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif">Pense-bête : accès refusé.</p>');
  }
  var url = urlApplication_();
  var params = 'url=' + encodeURIComponent(url) + '&cle=' + encodeURIComponent(p.cle);
  var lienTel = 'pensebete://connexion?' + params;
  var lienPc = 'https://graalneox.github.io/pense-bete/#' + params;
  var html =
    '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font-family:sans-serif;background:#F3F4F9;margin:0;padding:24px;color:#1C1D24}' +
    '.c{background:#fff;border-radius:18px;padding:20px;margin:0 auto 16px;max-width:460px;box-shadow:0 2px 8px rgba(0,0,0,.06)}' +
    'a.b{display:block;text-align:center;background:#3949AB;color:#fff;padding:16px;border-radius:14px;text-decoration:none;font-weight:700;font-size:17px;margin-top:12px}' +
    'h1{font-size:24px;text-align:center}p{color:#6E7080;line-height:1.4}</style></head><body>' +
    '<h1>📝 Connexion Pense-bête</h1>' +
    '<div class="c"><b>📱 Sur ton téléphone</b><p>Pense-bête doit être installé (version avec synchronisation).</p>' +
    '<a class="b" href="' + lienTel + '" target="_top">Connecter l\'appli du téléphone</a></div>' +
    '<div class="c"><b>💻 Sur ton PC</b><p>Ouvre ce lien sur le PC, puis installe la page comme une appli (icône dans la barre d\'adresse).</p>' +
    '<a class="b" href="' + lienPc + '" target="_top">Ouvrir Pense-bête sur ce PC</a></div>' +
    '</body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('Pense-bête — connexion').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** API : le téléphone et le PC envoient { cle, action, ... } en JSON */
function doPost(e) {
  var rep;
  try {
    var req = JSON.parse(e.postData.contents);
    if (req.cle !== PropertiesService.getScriptProperties().getProperty('CLE')) throw new Error('Clé invalide');
    var verrou = LockService.getScriptLock();
    verrou.waitLock(25000);
    try {
      if (req.action === 'sync') rep = synchroniser_(req);
      else if (req.action === 'agendas') rep = listerAgendas_();
      else if (req.action === 'choisirAgendas') rep = choisirAgendas_(req.agendas);
      else throw new Error('Action inconnue : ' + req.action);
    } finally {
      verrou.releaseLock();
    }
    rep.ok = true;
  } catch (err) {
    rep = { ok: false, erreur: String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(rep)).setMimeType(ContentService.MimeType.JSON);
}

// ----------------------------------------------------------------------------------------------
// Synchronisation
// ----------------------------------------------------------------------------------------------

/**
 * req = { depuis: nombre (ms), elements: [...], listes: [...], articles: [...] }
 * Règle : pour chaque ligne, la version la plus récente (modifieLe) gagne.
 * Réponse : toutes les lignes modifiées après `depuis` (y compris celles du serveur) + l'heure du serveur.
 */
function synchroniser_(req) {
  var maintenant = Date.now();
  var tables = {
    Elements: lireTable_('Elements'),
    Listes: lireTable_('Listes'),
    Articles: lireTable_('Articles'),
  };
  var aReconcilier = {}; // uid d'éléments dont l'événement Google doit être mis à jour

  appliquer_(tables.Elements, req.elements, maintenant, function (ligne) { aReconcilier[ligne.uid] = true; });
  appliquer_(tables.Listes, req.listes, maintenant, function (ligne, ancienne) {
    if (ligne.elementUid) aReconcilier[ligne.elementUid] = true;
    if (ancienne && ancienne.elementUid) aReconcilier[ancienne.elementUid] = true;
  });
  appliquer_(tables.Articles, req.articles, maintenant, function (ligne) {
    var l = tables.Articles.parUid[ligne.uid] && tables.Listes.parUid[ligne.listeUid];
    if (l && l.elementUid) aReconcilier[l.elementUid] = true;
  });

  var reglages = lireReglages_();

  // 1. Ce que l'utilisateur a pu changer directement dans Google Calendar (événements proches)
  verifierAgenda_(tables, reglages, maintenant, aReconcilier);

  // 2. Mise à jour de Google Calendar pour les éléments modifiés
  Object.keys(aReconcilier).forEach(function (uid) {
    var el = tables.Elements.parUid[uid];
    if (el) {
      try {
        reconcilier_(el, tables, reglages);
      } catch (err) {
        console.error('Agenda — ' + el.titre + ' : ' + err);
      }
    }
  });

  ecrireTable_('Elements', tables.Elements);
  ecrireTable_('Listes', tables.Listes);
  ecrireTable_('Articles', tables.Articles);

  var depuis = Number(req.depuis) || 0;
  function nouveaux(t) {
    return t.lignes.filter(function (l) { return Number(l.recuLe) > depuis; }).map(sansChampsServeur_);
  }
  return {
    maintenant: maintenant,
    elements: nouveaux(tables.Elements),
    listes: nouveaux(tables.Listes),
    articles: nouveaux(tables.Articles),
  };
}

/** Fusionne les lignes reçues : la plus récente gagne. Les champs serveur sont conservés. */
function appliquer_(table, recues, maintenant, siChange) {
  (recues || []).forEach(function (r) {
    if (!r || !r.uid) return;
    var existante = table.parUid[r.uid];
    if (existante && Number(existante.modifieLe) >= Number(r.modifieLe)) return;
    var ancienne = existante ? JSON.parse(JSON.stringify(existante)) : null;
    var ligne = existante || {};
    Object.keys(r).forEach(function (k) {
      if (CHAMPS_SERVEUR.indexOf(k) === -1) ligne[k] = r[k];
    });
    ligne.recuLe = maintenant;
    if (!existante) {
      table.lignes.push(ligne);
      table.parUid[r.uid] = ligne;
    }
    siChange(ligne, ancienne);
  });
}

function sansChampsServeur_(l) {
  var copie = {};
  Object.keys(l).forEach(function (k) {
    if (CHAMPS_SERVEUR.indexOf(k) === -1) copie[k] = l[k];
  });
  return copie;
}

// ----------------------------------------------------------------------------------------------
// Google Calendar
// ----------------------------------------------------------------------------------------------

/** Un élément doit avoir un événement s'il est planifié (ou fait) avec un jour */
function doitAvoirEvenement_(el) {
  return !Number(el.supprime) && (el.statut === 'planifie' || el.statut === 'fait') && !!el.jour;
}

function agendaPour_(el, reglages) {
  var id = reglages['agenda_' + (el.type === 'rappel' || el.type === 'rdv' ? el.type : 'tache')];
  return (id && CalendarApp.getCalendarById(id)) || CalendarApp.getDefaultCalendar();
}

/**
 * Retrouve l'événement Google d'un élément.
 * Attention : CalendarApp.getEventById ne cherche que dans l'agenda principal ; il faut donc
 * chercher dans chaque agenda (celui du type de l'élément d'abord, puis les autres agendas de Pense-bête).
 */
function trouverEvenement_(el, reglages) {
  if (!el.gEventId) return null;
  var ids = [];
  var premier = agendaPour_(el, reglages || lireReglages_()).getId();
  ids.push(premier);
  ['tache', 'rappel', 'rdv'].forEach(function (k) {
    var id = (reglages || {})['agenda_' + k];
    if (id && ids.indexOf(id) === -1) ids.push(id);
  });
  var defaut = CalendarApp.getDefaultCalendar().getId();
  if (ids.indexOf(defaut) === -1) ids.push(defaut);
  for (var i = 0; i < ids.length; i++) {
    var agenda = CalendarApp.getCalendarById(ids[i]);
    if (!agenda) continue;
    try {
      var evt = el.gSerie ? agenda.getEventSeriesById(el.gEventId) : agenda.getEventById(el.gEventId);
      if (evt) return evt;
    } catch (e) {
      /* pas dans cet agenda */
    }
  }
  return null;
}

/** Crée, met à jour ou supprime l'événement Google d'un élément */
function reconcilier_(el, tables, reglages) {
  var evt = trouverEvenement_(el, reglages) || adopter_(el, reglages);
  if (!doitAvoirEvenement_(el)) {
    if (evt) evt.deleteEvent();
    el.gEventId = '';
    el.gSerie = '';
    return;
  }
  var agenda = agendaPour_(el, reglages);
  var titre = (el.statut === 'fait' && el.type !== 'rdv' ? '✅ ' : '') + el.titre;
  var description = descriptionPour_(el, tables);
  var b = bornes_(el);
  var serie = !!el.repetition;

  // Événement existant, même agenda, même forme : simple mise à jour
  if (evt && !serie && !el.gSerie && evt.getOriginalCalendarId() === agenda.getId()) {
    if (b.journee) evt.setAllDayDate(b.debut);
    else evt.setTime(b.debut, b.fin);
    evt.setTitle(titre);
    evt.setDescription(description);
    return;
  }
  if (evt && serie && el.gSerie && memeSerie_(el)) {
    evt.setTitle(titre);
    evt.setDescription(description);
    return;
  }

  // Sinon : on recrée
  if (evt) evt.deleteEvent();
  var nouveau;
  if (serie) {
    var regle = CalendarApp.newRecurrence();
    if (el.repetition === 'semaine') regle.addWeeklyRule();
    else if (el.repetition === 'mois') regle.addMonthlyRule();
    else regle.addYearlyRule();
    nouveau = b.journee
      ? agenda.createAllDayEventSeries(titre, b.debut, regle, { description: description })
      : agenda.createEventSeries(titre, b.debut, b.fin, regle, { description: description });
  } else {
    nouveau = b.journee
      ? agenda.createAllDayEvent(titre, b.debut, { description: description })
      : agenda.createEvent(titre, b.debut, b.fin, { description: description });
  }
  // Pas d'alerte Google : c'est le téléphone (Pense-bête) qui notifie
  nouveau.removeAllReminders();
  el.gEventId = nouveau.getId();
  el.gSerie = serie ? 1 : '';
  PropertiesService.getScriptProperties().setProperty('forme_' + el.uid, formeSerie_(el));
}

/**
 * Reprise des événements créés par l'ancienne version de l'appli (directement sur le téléphone) :
 * on cherche ce jour-là un événement « Pense-bête » de même titre, pour ne pas créer de doublon.
 */
function adopter_(el, reglages) {
  if (el.gEventId || !doitAvoirEvenement_(el)) return null;
  var b = bornes_(el);
  var titre = String(el.titre).replace(/^✅\s*/, '');
  var candidats = agendaPour_(el, reglages).getEventsForDay(b.debut).filter(function (e) {
    return e.getTitle().replace(/^✅\s*/, '') === titre && String(e.getDescription()).indexOf('— Pense-bête') >= 0;
  });
  if (!candidats.length) return null;
  if (el.repetition) {
    // Série répétée créée par l'ancienne version : on reprend toute la série
    if (!candidats[0].isRecurringEvent()) return null;
    var serie = candidats[0].getEventSeries();
    el.gEventId = serie.getId();
    el.gSerie = 1;
    PropertiesService.getScriptProperties().setProperty('forme_' + el.uid, formeSerie_(el));
    return serie;
  }
  el.gEventId = candidats[0].getId();
  el.gSerie = '';
  return candidats[0];
}

/** Une série n'est mise à jour en place que si sa date, son heure et sa répétition n'ont pas changé */
function formeSerie_(el) {
  return [el.jour, el.heure, el.dureeMin, el.repetition, el.type].join('|');
}
function memeSerie_(el) {
  return PropertiesService.getScriptProperties().getProperty('forme_' + el.uid) === formeSerie_(el);
}

function bornes_(el) {
  var j = String(el.jour).split('-').map(Number);
  if (!el.heure) return { journee: true, debut: new Date(j[0], j[1] - 1, j[2]) };
  var h = String(el.heure).split(':').map(Number);
  var debut = new Date(j[0], j[1] - 1, j[2], h[0], h[1]);
  var fin = new Date(debut.getTime() + (Number(el.dureeMin) || 30) * 60000);
  return { journee: false, debut: debut, fin: fin };
}

function descriptionPour_(el, tables) {
  var morceaux = [];
  if (el.note) morceaux.push(el.note);
  tables.Listes.lignes
    .filter(function (l) { return l.elementUid === el.uid && !Number(l.supprime); })
    .forEach(function (l) {
      var articles = tables.Articles.lignes
        .filter(function (a) { return a.listeUid === l.uid && !Number(a.supprime); })
        .sort(function (a, b) { return Number(a.ordre) - Number(b.ordre); })
        .map(function (a) { return (Number(a.coche) ? '☑ ' : '☐ ') + a.texte; });
      morceaux.push('🛒 ' + l.nom + '\n' + (articles.length ? articles.join('\n') : '(vide)'));
    });
  morceaux.push('— Pense-bête');
  return morceaux.join('\n\n');
}

/**
 * Prend en compte ce qui a été changé directement dans Google Calendar
 * (pour les éléments planifiés non répétés, de -14 à +60 jours) :
 * événement supprimé → abandonné ; titre commençant par ✅ → fait ; date ou heure déplacée → mise à jour.
 */
function verifierAgenda_(tables, reglages, maintenant, aReconcilier) {
  var auj = new Date();
  var min = formater_(new Date(auj.getTime() - 14 * 86400000), 'yyyy-MM-dd');
  var max = formater_(new Date(auj.getTime() + 60 * 86400000), 'yyyy-MM-dd');
  tables.Elements.lignes.forEach(function (el) {
    if (aReconcilier[el.uid] || el.statut !== 'planifie' || el.repetition || !el.gEventId || Number(el.supprime)) return;
    if (String(el.jour) < min || String(el.jour) > max) return;
    var evt = trouverEvenement_(el, reglages);
    if (!evt) {
      el.statut = 'abandonne';
      el.gEventId = '';
      el.modifieLe = maintenant;
      el.recuLe = maintenant;
      return;
    }
    if (evt.getTitle().indexOf('✅') === 0) {
      el.statut = 'fait';
      el.modifieLe = maintenant;
      el.recuLe = maintenant;
      return;
    }
    var jour = formater_(evt.isAllDayEvent() ? evt.getAllDayStartDate() : evt.getStartTime(), 'yyyy-MM-dd');
    var heure = evt.isAllDayEvent() ? '' : formater_(evt.getStartTime(), 'HH:mm');
    if (jour !== String(el.jour) || heure !== String(el.heure || '')) {
      el.jour = jour;
      el.heure = heure;
      el.modifieLe = maintenant;
      el.recuLe = maintenant;
    }
  });
}

function formater_(d, motif) {
  return Utilities.formatDate(d, FUSEAU, motif);
}

// ----------------------------------------------------------------------------------------------
// Agendas (réglages)
// ----------------------------------------------------------------------------------------------

function listerAgendas_() {
  var reglages = lireReglages_();
  return {
    agendas: CalendarApp.getAllOwnedCalendars().map(function (a) {
      return { id: a.getId(), nom: a.getName(), couleur: a.getColor() };
    }),
    choix: { tache: reglages.agenda_tache || '', rappel: reglages.agenda_rappel || '', rdv: reglages.agenda_rdv || '' },
  };
}

function choisirAgendas_(agendas) {
  ['tache', 'rappel', 'rdv'].forEach(function (k) {
    if (agendas && agendas[k]) ecrireReglage_('agenda_' + k, agendas[k]);
  });
  return listerAgendas_();
}

// ----------------------------------------------------------------------------------------------
// Lecture / écriture du Google Sheet
// ----------------------------------------------------------------------------------------------

function lireTable_(nom) {
  var f = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nom);
  var cols = COLONNES[nom];
  var valeurs = f.getLastRow() > 1 ? f.getRange(2, 1, f.getLastRow() - 1, cols.length).getValues() : [];
  var lignes = valeurs
    .filter(function (v) { return v[0] !== ''; })
    .map(function (v) {
      var o = {};
      cols.forEach(function (c, i) {
        o[c] = v[i] instanceof Date ? formater_(v[i], c === 'heure' ? 'HH:mm' : 'yyyy-MM-dd') : v[i];
      });
      return o;
    });
  // Lignes enregistrées par une version précédente (sans recuLe) : on les renverra une fois à tous les appareils
  var maintenant = Date.now();
  lignes.forEach(function (l) {
    if (cols.indexOf('recuLe') >= 0 && !Number(l.recuLe)) l.recuLe = maintenant;
  });
  var parUid = {};
  lignes.forEach(function (l) { parUid[l.uid] = l; });
  return { lignes: lignes, parUid: parUid };
}

function ecrireTable_(nom, table) {
  var f = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nom);
  var cols = COLONNES[nom];
  f.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  if (f.getLastRow() > 1) f.getRange(2, 1, f.getLastRow() - 1, cols.length).clearContent();
  if (!table.lignes.length) return;
  var valeurs = table.lignes.map(function (l) {
    return cols.map(function (c) { return l[c] === undefined || l[c] === null ? '' : l[c]; });
  });
  // Texte brut pour éviter que Sheets transforme les dates / heures
  f.getRange(2, 1, valeurs.length, cols.length).setNumberFormat('@').setValues(valeurs);
}

function lireReglages_() {
  var f = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Reglages');
  var r = {};
  if (f && f.getLastRow() > 1) {
    f.getRange(2, 1, f.getLastRow() - 1, 2).getValues().forEach(function (v) {
      if (v[0]) r[v[0]] = v[1];
    });
  }
  return r;
}

function ecrireReglage_(cle, valeur) {
  var f = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Reglages');
  var n = f.getLastRow();
  var cles = n > 1 ? f.getRange(2, 1, n - 1, 1).getValues().map(function (v) { return v[0]; }) : [];
  var i = cles.indexOf(cle);
  if (i >= 0) f.getRange(i + 2, 2).setValue(valeur);
  else f.appendRow([cle, valeur]);
}
