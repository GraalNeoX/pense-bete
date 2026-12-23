// Réglages : connexion à la base commune, synchronisation, agendas Google, rappel quotidien de la pile
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { heureRappelTri, majRappelTri } from '../notifications';
import * as sync from '../sync';
import { C, S } from '../theme';
import { CleAgenda, LIBELLES_AGENDAS, TYPES } from '../types';
import { Bouton, EnTete, Puce, Section } from '../ui';

const CLES: CleAgenda[] = ['tache', 'rappel', 'rdv'];
const HEURES: (number | null)[] = [8, 12, 18, 20, 21, null];

function ilYa(ms: number | null): string {
  if (!ms) return 'jamais';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  return `il y a ${Math.round(s / 3600)} h`;
}

export default function Reglages({ premier, connecte, onTermine }: { premier?: boolean; connecte?: boolean; onTermine: () => void }) {
  const [etat, setEtat] = useState(sync.etatSync());
  const [agendas, setAgendas] = useState<cal.InfoAgenda[] | null>(null);
  const [choix, setChoix] = useState<Record<CleAgenda, string> | null>(null);
  const [erreurAgendas, setErreurAgendas] = useState<string | null>(null);
  const [heure, setHeure] = useState<number | null>(heureRappelTri());
  const configuree = sync.estConfiguree();

  useEffect(() => sync.suivreSync(setEtat), []);

  const chargerAgendas = useCallback(async () => {
    if (!sync.estConfiguree()) return;
    setErreurAgendas(null);
    try {
      const r = await cal.listerAgendas();
      setAgendas(r.agendas);
      setChoix(r.choix);
    } catch (e: any) {
      setErreurAgendas(e?.message ?? String(e));
    }
  }, []);

  useEffect(() => {
    chargerAgendas();
  }, [chargerAgendas, configuree]);

  async function choisir(k: CleAgenda, id: string) {
    if (!choix) return;
    const nouveau = { ...choix, [k]: id };
    setChoix(nouveau);
    try {
      await cal.choisirAgendas(nouveau);
    } catch (e: any) {
      setErreurAgendas(e?.message ?? String(e));
    }
  }

  function enregistrer() {
    db.enregistrerReglage('heure_rappel_tri', heure === null ? 'off' : String(heure));
    majRappelTri();
    onTermine();
  }

  function plusTard() {
    db.enregistrerReglage('connexion_plus_tard', '1');
    onTermine();
  }

  return (
    <View style={S.ecran}>
      <EnTete titre={premier ? 'Bienvenue 👋' : 'Réglages'} retour={premier ? undefined : onTermine} />
      <ScrollView contentContainerStyle={S.contenu}>
        {/* Connexion à la base commune */}
        <Section titre="Connexion PC ↔ téléphone">
          {configuree ? (
            <View style={[S.carte, { gap: 10 }]}>
              {connecte && (
                <View style={[S.ligne, { backgroundColor: C.succesClair, borderRadius: 12, padding: 10 }]}>
                  <Text style={{ fontSize: 18 }}>🎉</Text>
                  <Text style={{ flex: 1, color: C.succes, fontWeight: '700' }}>Pense-bête est relié à ta base commune.</Text>
                </View>
              )}
              <View style={S.ligne}>
                <Text style={{ fontSize: 20 }}>
                  {etat.statut === 'erreur' ? '⚠️' : etat.statut === 'en-cours' ? '🔄' : '✅'}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={[S.texte, { fontWeight: '700' }]}>
                    {etat.statut === 'erreur' ? 'Synchronisation en échec' : etat.statut === 'en-cours' ? 'Synchronisation…' : 'Synchronisé'}
                  </Text>
                  <Text style={S.doux}>
                    {etat.statut === 'erreur' ? etat.erreur : `Dernière synchro : ${ilYa(etat.derniere)}`}
                  </Text>
                </View>
                {etat.statut === 'en-cours' && <ActivityIndicator color={C.primaire} />}
              </View>
              <Bouton titre="🔄 Synchroniser maintenant" variante="secondaire" petit onPress={() => sync.synchroniser()} />
            </View>
          ) : (
            <View style={[S.carte, { backgroundColor: C.jauneClair, gap: 8 }]}>
              <Text style={[S.texte, { fontWeight: '700' }]}>Relie Pense-bête à ta base commune (Google Sheet)</Text>
              <Text style={S.texte}>
                1. Sur ce téléphone, ouvre ton Google Sheet « Pense-bête » et l'onglet « Connexion ».{'\n'}
                2. Appuie sur « Ouvrir la page de connexion ».{'\n'}
                3. Appuie sur « Connecter l'appli du téléphone » : Pense-bête s'ouvre et se relie tout seul.
              </Text>
              <Text style={S.doux}>
                Une fois relié, ce que tu planifies part dans Google Agenda via la base, et tu retrouves tout sur ton PC.
              </Text>
            </View>
          )}
        </Section>

        {/* Agendas Google (choisis dans la base) */}
        {configuree && (
          <Section titre="Agendas Google">
            {erreurAgendas && <Text style={{ color: C.danger }}>{erreurAgendas}</Text>}
            {!agendas && !erreurAgendas && <Text style={S.doux}>Chargement des agendas…</Text>}
            {agendas &&
              choix &&
              CLES.map((k) => (
                <View key={k} style={[S.carte, { borderLeftWidth: 5, borderLeftColor: TYPES[k].couleur }]}>
                  <Text style={S.sousTitre}>
                    {TYPES[k].emoji} {LIBELLES_AGENDAS[k]}
                  </Text>
                  <View style={S.enveloppe}>
                    {agendas.map((a) => (
                      <Puce key={a.id} texte={a.nom} couleur={a.couleur || C.primaire} actif={choix[k] === a.id} onPress={() => choisir(k, a.id)} />
                    ))}
                  </View>
                </View>
              ))}
            {agendas && <Bouton titre="🔄 Actualiser la liste des agendas" variante="discret" petit onPress={chargerAgendas} />}
          </Section>
        )}

        {/* Rappel quotidien */}
        <Section titre="Notifications">
          <View style={S.carte}>
            <Text style={S.sousTitre}>📥 Rappel quotidien de la pile</Text>
            <Text style={[S.doux, { marginTop: -6 }]}>S'il reste des pense-bêtes à planifier</Text>
            <View style={S.enveloppe}>
              {HEURES.map((h) => (
                <Puce key={String(h)} texte={h === null ? 'Jamais' : `${h} h`} actif={heure === h} onPress={() => setHeure(h)} />
              ))}
            </View>
          </View>
        </Section>

        <Bouton titre={premier && !configuree ? 'Continuer' : 'Enregistrer'} onPress={enregistrer} />
        {premier && !configuree && <Bouton titre="Plus tard (sans synchronisation)" variante="discret" petit onPress={plusTard} />}
        {configuree && !premier && (
          <Bouton
            titre="Déconnecter ce téléphone"
            variante="discret"
            petit
            onPress={() => {
              sync.deconnecter();
              setAgendas(null);
            }}
          />
        )}
      </ScrollView>
    </View>
  );
}
