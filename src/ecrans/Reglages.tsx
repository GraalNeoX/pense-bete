// Choix des agendas Google et de l'heure du rappel de tri
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { heureRappelTri, majRappelTri } from '../notifications';
import { C, S } from '../theme';
import { CleAgenda, LIBELLES_AGENDAS } from '../types';
import { Bouton, EnTete, Puce } from '../ui';

const CLES: CleAgenda[] = ['tache', 'rappel', 'rdv'];
const NOMS_PROBABLES: Record<CleAgenda, RegExp> = {
  tache: /t[aâ]che/i,
  rappel: /rappel/i,
  rdv: /rendez|rdv/i,
};
const HEURES: (number | null)[] = [8, 12, 18, 20, 21, null];

export default function Reglages({ premier, onTermine }: { premier?: boolean; onTermine: () => void }) {
  const [agendas, setAgendas] = useState<cal.InfoAgenda[] | null>(null);
  const [choix, setChoix] = useState<Record<CleAgenda, string | null>>({
    tache: cal.agendaConfigure('tache'),
    rappel: cal.agendaConfigure('rappel'),
    rdv: cal.agendaConfigure('rdv'),
  });
  const [heure, setHeure] = useState<number | null>(heureRappelTri());

  const charger = useCallback(async () => {
    const liste = await cal.listerAgendas();
    setAgendas(liste);
    // Pré-sélection : un agenda nommé "Tâches", "Rappels"… sinon l'agenda principal
    setChoix((c) => {
      const r = { ...c };
      for (const k of CLES) {
        if (r[k] && liste.some((a) => a.id === r[k])) continue;
        r[k] = liste.find((a) => NOMS_PROBABLES[k].test(a.titre))?.id ?? liste.find((a) => a.principal)?.id ?? null;
      }
      return r;
    });
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  function enregistrer() {
    for (const k of CLES) db.enregistrerReglage(`agenda_${k}`, choix[k]);
    db.enregistrerReglage('heure_rappel_tri', heure === null ? 'off' : String(heure));
    majRappelTri();
    onTermine();
  }

  const complet = CLES.every((k) => !!choix[k]);

  return (
    <View style={S.ecran}>
      <EnTete titre={premier ? 'Bienvenue 👋' : 'Réglages'} retour={premier ? undefined : onTermine} />
      <ScrollView contentContainerStyle={S.contenu}>
        {premier && (
          <View style={S.carte}>
            <Text style={S.texte}>
              Choisis dans quel agenda Google chaque type d'ajout doit aller.
            </Text>
            <Text style={S.doux}>
              Conseil : crée d'abord les agendas « Tâches », « Rappels » et « Rendez-vous » sur calendar.google.com (ordinateur),
              puis appuie sur « Actualiser ». S'ils n'apparaissent pas, active leur synchronisation dans les paramètres de
              l'appli Google Agenda.
            </Text>
          </View>
        )}

        {agendas === null && <Text style={S.doux}>Chargement des agendas…</Text>}
        {agendas?.length === 0 && (
          <Text style={{ color: C.danger }}>Aucun agenda modifiable trouvé sur ce téléphone.</Text>
        )}

        {agendas &&
          CLES.map((k) => (
            <View key={k} style={S.carte}>
              <Text style={S.sousTitre}>{LIBELLES_AGENDAS[k]}</Text>
              <View style={S.enveloppe}>
                {agendas.map((a) => (
                  <Puce
                    key={a.id}
                    texte={a.titre === a.compte ? `${a.titre} (principal)` : a.titre}
                    couleur={a.couleur}
                    actif={choix[k] === a.id}
                    onPress={() => setChoix((c) => ({ ...c, [k]: a.id }))}
                  />
                ))}
              </View>
            </View>
          ))}

        <Bouton titre="🔄 Actualiser la liste des agendas" variante="discret" onPress={charger} />

        <View style={S.carte}>
          <Text style={S.sousTitre}>Rappel quotidien s'il reste des choses à planifier</Text>
          <View style={S.enveloppe}>
            {HEURES.map((h) => (
              <Puce key={String(h)} texte={h === null ? 'Jamais' : `${h} h`} actif={heure === h} onPress={() => setHeure(h)} />
            ))}
          </View>
        </View>

        <Bouton titre="Enregistrer" onPress={enregistrer} desactive={!complet} />
      </ScrollView>
    </View>
  );
}
