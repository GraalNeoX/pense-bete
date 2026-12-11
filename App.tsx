// Pense-bête : capture rapide → boîte de réception → tri guidé → Google Calendar
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as cal from './src/calendar';
import * as db from './src/db';
import { cleJour } from './src/dates';
import Agenda from './src/ecrans/Agenda';
import Capture from './src/ecrans/Capture';
import Question from './src/ecrans/Question';
import Reglages from './src/ecrans/Reglages';
import Retard from './src/ecrans/Retard';
import Tri from './src/ecrans/Tri';
import UnJour from './src/ecrans/UnJour';
import { Ecran } from './src/navigation';
import { configurerNotifications, majRappelTri } from './src/notifications';
import { S } from './src/theme';
import { Bouton, Chargement } from './src/ui';

db.initDb();

/** Au-delà de cette absence, on refait le parcours d'ouverture (retards → tri → agenda) */
const ABSENCE_MAX_MS = 30 * 60 * 1000;

export default function App() {
  const [ecran, setEcran] = useState<Ecran>({ nom: 'demarrage' });
  const quitteLe = useRef<number | null>(null);

  /** Après les retards : on propose le tri s'il y a des éléments dans la boîte */
  const apresRetards = useCallback(() => {
    setEcran(db.compter('inbox') > 0 ? { nom: 'question' } : { nom: 'agenda' });
  }, []);

  const demarrer = useCallback(async () => {
    setEcran({ nom: 'demarrage' });
    if (!(await cal.demanderPermission())) {
      setEcran({ nom: 'permission' });
      return;
    }
    await configurerNotifications();
    if (!cal.agendasOk()) {
      setEcran({ nom: 'reglages', premier: true });
      return;
    }
    const auj = cleJour(new Date());
    db.archiverPasses(auj);
    // Prend en compte ce qui a été modifié directement dans Google Calendar
    for (const el of db.enRetard(auj)) {
      try {
        await cal.synchroniser(el);
      } catch {
        /* ignoré */
      }
    }
    await majRappelTri();
    if (db.enRetard(auj).length > 0) setEcran({ nom: 'retard' });
    else apresRetards();
  }, [apresRetards]);

  useEffect(() => {
    demarrer();
  }, [demarrer]);

  // Retour dans l'appli après une longue absence → on refait le parcours d'ouverture
  useEffect(() => {
    const abo = AppState.addEventListener('change', (etat) => {
      if (etat === 'background') quitteLe.current = Date.now();
      if (etat === 'active' && quitteLe.current && Date.now() - quitteLe.current > ABSENCE_MAX_MS) {
        quitteLe.current = null;
        demarrer();
      }
    });
    return () => abo.remove();
  }, [demarrer]);

  // Bouton retour Android : revient à l'agenda
  useEffect(() => {
    const abo = BackHandler.addEventListener('hardwareBackPress', () => {
      if (['agenda', 'demarrage', 'permission'].includes(ecran.nom) || (ecran.nom === 'reglages' && ecran.premier)) return false;
      setEcran({ nom: 'agenda' });
      return true;
    });
    return () => abo.remove();
  }, [ecran]);

  let contenu: React.ReactNode;
  switch (ecran.nom) {
    case 'demarrage':
      contenu = <Chargement />;
      break;
    case 'permission':
      contenu = (
        <View style={[S.contenu, { flex: 1, justifyContent: 'center' }]}>
          <Text style={[S.titre, { textAlign: 'center' }]}>Accès à l'agenda nécessaire</Text>
          <Text style={[S.texte, { textAlign: 'center' }]}>
            Pense-bête a besoin d'accéder à ton agenda pour y placer tes tâches, rappels et rendez-vous.
          </Text>
          <Bouton titre="Réessayer" onPress={demarrer} />
          <Bouton titre="Ouvrir les paramètres" variante="secondaire" onPress={() => Linking.openSettings()} />
        </View>
      );
      break;
    case 'reglages':
      contenu = <Reglages premier={ecran.premier} onTermine={ecran.premier ? demarrer : () => setEcran({ nom: 'agenda' })} />;
      break;
    case 'retard':
      contenu = <Retard onTermine={apresRetards} />;
      break;
    case 'question':
      contenu = <Question aller={setEcran} />;
      break;
    case 'tri':
      contenu = <Tri key={ecran.ids.join(',')} ids={ecran.ids} aller={setEcran} />;
      break;
    case 'capture':
      contenu = <Capture aller={setEcran} />;
      break;
    case 'unjour':
      contenu = <UnJour aller={setEcran} />;
      break;
    default:
      contenu = <Agenda aller={setEcran} />;
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={S.ecran} edges={['top', 'bottom']}>
        <StatusBar style="dark" />
        {contenu}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
