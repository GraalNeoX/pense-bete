// Choix des agendas Google et de l'heure du rappel de tri
import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { heureRappelTri, majRappelTri } from '../notifications';
import { C, S } from '../theme';
import { CleAgenda, LIBELLES_AGENDAS, TYPES } from '../types';
import { Bouton, EnTete, Puce } from '../ui';

const CLES: CleAgenda[] = ['tache', 'rappel', 'rdv'];
const NOMS_PROBABLES: Record<CleAgenda, RegExp> = {
  tache: /t[aâ]che/i,
  rappel: /rappel/i,
  rdv: /rendez|rdv/i,
};
const HEURES: (number | null)[] = [8, 12, 18, 20, 21, null];

/** Regroupe les agendas par compte (comptes Google d'abord) */
function comptes(agendas: cal.InfoAgenda[]) {
  const groupes: { compte: string; google: boolean; liste: cal.InfoAgenda[] }[] = [];
  for (const a of agendas) {
    let g = groupes.find((x) => x.compte === a.compte && x.google === a.google);
    if (!g) groupes.push((g = { compte: a.compte, google: a.google, liste: [] }));
    g.liste.push(a);
  }
  return groupes;
}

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
    // Pré-sélection parmi les agendas Google : un agenda nommé "Tâches", "Rappels"… sinon l'agenda principal
    // (on évite les agendas locaux du téléphone, par ex. « Rappels » de Samsung, invisibles dans Google Agenda)
    const google = liste.filter((a) => a.google);
    const candidats = google.length ? google : liste;
    setChoix((c) => {
      const r = { ...c };
      for (const k of CLES) {
        if (r[k] && liste.some((a) => a.id === r[k])) continue;
        r[k] = candidats.find((a) => NOMS_PROBABLES[k].test(a.titre))?.id ?? candidats.find((a) => a.principal)?.id ?? null;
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
          <View style={[S.carte, { backgroundColor: C.jauneClair }]}>
            <Text style={[S.texte, { fontWeight: '700' }]}>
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

        {agendas && <Text style={S.section}>Agendas Google</Text>}
        {agendas &&
          CLES.map((k) => (
            <View key={k} style={[S.carte, { borderLeftWidth: 5, borderLeftColor: TYPES[k].couleur }]}>
              <Text style={S.sousTitre}>
                {TYPES[k].emoji} {LIBELLES_AGENDAS[k]}
              </Text>
              {comptes(agendas).map(({ compte, google, liste }) => (
                <View key={compte} style={{ gap: 6 }}>
                  <Text style={S.doux}>{google ? `Google · ${compte}` : `Sur le téléphone uniquement (${compte}) — invisible dans Google Agenda`}</Text>
                  <View style={S.enveloppe}>
                    {liste.map((a) => (
                      <Puce
                        key={a.id}
                        texte={a.titre === a.compte ? 'Agenda principal' : a.titre}
                        couleur={a.couleur}
                        actif={choix[k] === a.id}
                        onPress={() => setChoix((c) => ({ ...c, [k]: a.id }))}
                      />
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ))}

        <Bouton titre="🔄 Actualiser la liste des agendas" variante="discret" onPress={charger} />

        <Text style={S.section}>Notifications</Text>
        <View style={S.carte}>
          <Text style={S.sousTitre}>📥 Rappel quotidien de la pile</Text>
          <Text style={[S.doux, { marginTop: -6 }]}>S'il reste des pense-bêtes à planifier</Text>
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
