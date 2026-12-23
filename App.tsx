// Pense-bête : capture rapide → pile à planifier → tri guidé → Google Calendar
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { clearSharedPayloads, getSharedPayloads, useIncomingShare } from 'expo-sharing';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as db from './src/db';
import { cleJour } from './src/dates';
import Agenda from './src/ecrans/Agenda';
import Capture from './src/ecrans/Capture';
import Liste from './src/ecrans/Liste';
import Listes from './src/ecrans/Listes';
import Question from './src/ecrans/Question';
import Reglages from './src/ecrans/Reglages';
import Retard from './src/ecrans/Retard';
import TacheDuJour from './src/ecrans/TacheDuJour';
import Tri from './src/ecrans/Tri';
import UnJour from './src/ecrans/UnJour';
import { Ecran } from './src/navigation';
import * as sync from './src/sync';
import { configurerNotifications, majRappelTri, traiterReponse } from './src/notifications';
import { S } from './src/theme';
import { TYPES, TypeAjout } from './src/types';
import { Bouton, Chargement } from './src/ui';

/** Au-delà de cette absence, on refait le parcours d'ouverture (retards → tri → agenda) */
const ABSENCE_MAX_MS = 30 * 60 * 1000;

function ecranTri(): Ecran {
  const ids = db.parStatut('inbox').map((e) => e.id);
  return ids.length ? { nom: 'tri', ids } : { nom: 'agenda' };
}

/** Liens du widget (pensebete://capture?type=rappel, pensebete://tri) et de la page de connexion (pensebete://connexion?…) */
function ecranDepuisLien(url: string | null): Ecran | null {
  if (!url || !url.startsWith('pensebete://')) return null;
  const chemin = url.replace('pensebete://', '');
  if (chemin.startsWith('connexion')) {
    if (!sync.configurerDepuisLien(url)) return null;
    sync.synchroniser();
    return { nom: 'reglages', connecte: true };
  }
  if (chemin.startsWith('tri')) return ecranTri();
  if (chemin.startsWith('capture')) {
    const type = /type=(\w+)/.exec(chemin)?.[1];
    if (type === 'idee') return { nom: 'capture', versIdees: true };
    if (type === 'liste') return { nom: 'capture', mode: 'liste' };
    return { nom: 'capture', type: type && type in TYPES ? (type as TypeAjout) : 'tache' };
  }
  return null;
}

/** Contenu reçu par « Partager vers Pense-bête » */
function ecranDepuisPartage(): Ecran | null {
  const recus = getSharedPayloads();
  if (!recus.length) return null;
  clearSharedPayloads();
  const texte = recus
    .map((p) => p.value)
    .filter(Boolean)
    .join('\n')
    .trim();
  return texte ? { nom: 'capture', texte } : null;
}

/** Notification touchée (hors boutons) */
function ecranDepuisNotif(rep: Notifications.NotificationResponse | null): Ecran | null {
  if (!rep || rep.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const data = rep.notification.request.content.data as { lien?: string; id?: number };
  if (data?.lien === 'tri') return ecranTri();
  // Notification d'une tâche → menu « Aujourd'hui / Effectuée / Repousser »
  const el = data?.id ? db.lire(Number(data.id)) : null;
  if (el && el.type === 'tache' && el.statut === 'planifie') return { nom: 'tacheDuJour', id: el.id };
  return null;
}

export default function App() {
  const [ecran, setEcran] = useState<Ecran>({ nom: 'demarrage' });
  const quitteLe = useRef<number | null>(null);
  const lienInitialTraite = useRef(false);
  /** Heure du dernier écran imposé par un lien / partage, pour ne pas l'écraser au démarrage */
  const ecranImposeLe = useRef(0);
  const dernierImpose = useRef<Ecran | null>(null);
  const partage = useIncomingShare();

  const imposer = useCallback((e: Ecran | null) => {
    if (!e) return false;
    ecranImposeLe.current = Date.now();
    dernierImpose.current = e;
    setEcran(e);
    return true;
  }, []);

  /** Après les retards : on propose le tri s'il y a des éléments dans la pile */
  const apresRetards = useCallback(() => {
    setEcran(db.compter('inbox') > 0 ? { nom: 'question' } : { nom: 'agenda' });
  }, []);

  const demarrer = useCallback(async () => {
    setEcran({ nom: 'demarrage' });
    await configurerNotifications();
    sync.activerSyncArrierePlan();

    // Ouverture par le widget, un partage, une notification ou le lien de connexion : on y va directement
    let direct = ecranDepuisPartage();
    if (!direct && !lienInitialTraite.current) {
      lienInitialTraite.current = true;
      direct = ecranDepuisLien((await Linking.getInitialURL()) ?? null);
    }
    if (!direct) {
      direct = ecranDepuisNotif(Notifications.getLastNotificationResponse());
      Notifications.clearLastNotificationResponse();
    }

    // Pas encore relié à la base commune : écran de connexion (sauf si « plus tard »)
    if (!direct && !sync.estConfiguree() && !db.reglage('connexion_plus_tard')) {
      setEcran({ nom: 'reglages', premier: true });
      return;
    }

    // Récupère les changements faits ailleurs (PC), sans attendre plus de 4 s
    await Promise.race([sync.synchroniser(), new Promise((ok) => setTimeout(ok, 4000))]);
    const auj = cleJour(new Date());
    db.archiverPasses(auj);
    majRappelTri(); // sans attendre

    if (imposer(direct)) return;
    // Un lien (widget, partage, notification) est arrivé pendant le démarrage : on y retourne
    if (Date.now() - ecranImposeLe.current < 5000 && dernierImpose.current) {
      setEcran(dernierImpose.current);
      return;
    }

    if (db.enRetard(auj).length > 0) setEcran({ nom: 'retard' });
    else apresRetards();
  }, [apresRetards, imposer]);

  useEffect(() => {
    demarrer();
  }, [demarrer]);

  // Appli déjà ouverte : lien du widget
  useEffect(() => {
    const abo = Linking.addEventListener('url', ({ url }) => imposer(ecranDepuisLien(url)));
    return () => abo.remove();
  }, [imposer]);

  // Appli déjà ouverte : contenu partagé
  useEffect(() => {
    if (partage.sharedPayloads.length > 0 && ecran.nom !== 'demarrage') imposer(ecranDepuisPartage());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partage.sharedPayloads]);

  // Notifications : boutons « +1 h / Demain / Fait » et appui sur la notification
  useEffect(() => {
    const abo = Notifications.addNotificationResponseReceivedListener((rep) => {
      if (rep.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) imposer(ecranDepuisNotif(rep));
      else traiterReponse(rep).catch(() => {});
    });
    return () => abo.remove();
  }, [imposer]);

  // Retour dans l'appli après une longue absence → on refait le parcours d'ouverture
  useEffect(() => {
    const abo = AppState.addEventListener('change', (etat) => {
      if (etat === 'background') quitteLe.current = Date.now();
      if (etat === 'active') sync.synchroniser(); // récupère ce qui a été fait sur le PC
      if (etat === 'active' && quitteLe.current && Date.now() - quitteLe.current > ABSENCE_MAX_MS) {
        quitteLe.current = null;
        // Retour via un bouton du widget / un partage : on ne refait pas le parcours d'ouverture
        if (Date.now() - ecranImposeLe.current < 5000) return;
        demarrer();
      }
    });
    return () => abo.remove();
  }, [demarrer]);

  // Bouton retour Android
  useEffect(() => {
    const abo = BackHandler.addEventListener('hardwareBackPress', () => {
      if (['agenda', 'demarrage'].includes(ecran.nom) || (ecran.nom === 'reglages' && ecran.premier)) return false;
      if (ecran.nom === 'liste') setEcran(ecran.retour ?? { nom: 'listes' });
      else setEcran({ nom: 'agenda' });
      return true;
    });
    return () => abo.remove();
  }, [ecran]);

  let contenu: React.ReactNode;
  switch (ecran.nom) {
    case 'demarrage':
      contenu = <Chargement />;
      break;
    case 'reglages':
      contenu = (
        <Reglages
          key={`${ecran.premier}-${ecran.connecte}`}
          premier={ecran.premier}
          connecte={ecran.connecte}
          onTermine={ecran.premier ? demarrer : () => setEcran({ nom: 'agenda' })}
        />
      );
      break;
    case 'retard':
      contenu = (
        <Retard
          key={String(ecran.depuisAccueil)}
          depuisAccueil={ecran.depuisAccueil}
          onTermine={ecran.depuisAccueil ? () => setEcran({ nom: 'agenda' }) : apresRetards}
        />
      );
      break;
    case 'question':
      contenu = <Question aller={setEcran} />;
      break;
    case 'tri':
      contenu = <Tri key={ecran.ids.join(',')} ids={ecran.ids} aller={setEcran} />;
      break;
    case 'capture':
      contenu = (
        <Capture
          key={`${ecran.type}-${ecran.versIdees}-${ecran.mode}-${ecran.texte}-${ecranImposeLe.current}`}
          aller={setEcran}
          typeInitial={ecran.type}
          versIdees={ecran.versIdees}
          modeInitial={ecran.mode}
          texteInitial={ecran.texte}
        />
      );
      break;
    case 'unjour':
      contenu = <UnJour aller={setEcran} />;
      break;
    case 'listes':
      contenu = <Listes aller={setEcran} />;
      break;
    case 'tacheDuJour':
      contenu = <TacheDuJour key={ecran.id} id={ecran.id} aller={setEcran} />;
      break;
    case 'liste':
      contenu = <Liste key={ecran.id} id={ecran.id} retour={ecran.retour} aller={setEcran} />;
      break;
    default:
      contenu = <Agenda aller={setEcran} />;
  }

  return (
    <SafeAreaProvider>
      {/* Les écrans avec une barre d'actions en bas gèrent eux-mêmes la zone de navigation d'Android */}
      <SafeAreaView style={S.ecran} edges={['tri', 'capture', 'liste'].includes(ecran.nom) ? ['top'] : ['top', 'bottom']}>
        <StatusBar style="dark" />
        {contenu}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
