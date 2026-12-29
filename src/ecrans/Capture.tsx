// Saisie rapide : tâche, rappel, rendez-vous, idée ou liste
import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as db from '../db';
import { analyserTexte, detecterType, formatJourHeure } from '../dates';
import { Aller, ModeCapture } from '../navigation';
import { majRappelTri } from '../notifications';
import { C, OMBRE, S } from '../theme';
import { TYPES, TypeAjout } from '../types';
import { BarreBas, EnTete } from '../ui';

const MODES: { mode: ModeCapture; emoji: string; libelle: string; couleur: string }[] = [
  { mode: 'tache', emoji: TYPES.tache.emoji, libelle: 'Tâche', couleur: TYPES.tache.couleur },
  { mode: 'rappel', emoji: TYPES.rappel.emoji, libelle: 'Rappel', couleur: TYPES.rappel.couleur },
  { mode: 'rdv', emoji: TYPES.rdv.emoji, libelle: 'RDV', couleur: TYPES.rdv.couleur },
  { mode: 'idee', emoji: '💡', libelle: 'Idée', couleur: '#8E24AA' },
  { mode: 'liste', emoji: '🛒', libelle: 'Liste', couleur: '#00838F' },
];

const TITRES: Record<ModeCapture, string> = {
  tache: 'Nouvelle tâche',
  rappel: 'Nouveau rappel',
  rdv: 'Nouveau rendez-vous',
  idee: 'Nouvelle idée',
  liste: 'Nouvelle liste',
};

const INDICES: Record<ModeCapture, string> = {
  tache: 'Ex. : appeler le garage jeudi',
  rappel: 'Ex. : sortir les poubelles ce soir 20h',
  rdv: 'Ex. : dentiste le 14 à 10h30',
  idee: 'Ton idée…',
  liste: 'Nom de la liste (ex. : Courses samedi)',
};

export default function Capture({
  aller,
  typeInitial,
  versIdees,
  modeInitial,
  texteInitial,
}: {
  aller: Aller;
  typeInitial?: TypeAjout;
  /** Ouvert depuis le bouton 💡 du widget */
  versIdees?: boolean;
  modeInitial?: ModeCapture;
  /** Texte reçu par "Partager vers Pense-bête" */
  texteInitial?: string;
}) {
  const [mode, setMode] = useState<ModeCapture>(
    modeInitial ?? (versIdees ? 'idee' : typeInitial ?? detecterType(texteInitial ?? '') ?? 'tache')
  );
  // Type choisi à la main (ou imposé par le widget) : on ne le change plus d'après le texte
  const modeManuel = useRef(!!(modeInitial || versIdees || typeInitial));
  const [titre, setTitre] = useState(texteInitial ?? '');
  const [note, setNote] = useState('');
  const [avecNote, setAvecNote] = useState(false);
  const [articles, setArticles] = useState('');
  const [ajoutes, setAjoutes] = useState({ pile: 0, idees: 0 });
  const [alerte, setAlerte] = useState(false);
  const champ = useRef<React.ComponentRef<typeof TextInput>>(null);

  const infoMode = MODES.find((m) => m.mode === mode)!;
  const estType = mode === 'tache' || mode === 'rappel' || mode === 'rdv';
  const typeDb: TypeAjout = estType ? (mode as TypeAjout) : 'tache';
  const suggestion = useMemo(() => (estType ? analyserTexte(titre) : null), [titre, estType]);

  /** Vérifie qu'il y a du texte, sinon le signale */
  function verifier(): boolean {
    if (titre.trim()) return true;
    setAlerte(true);
    champ.current?.focus();
    return false;
  }

  function enregistrer(statut: 'inbox' | 'unjour'): number {
    const id = db.ajouter(typeDb, titre, note, statut);
    majRappelTri();
    return id;
  }

  /** Ajoute sans quitter l'écran, pour enchaîner plusieurs saisies */
  function ranger(ou: 'pile' | 'idees') {
    if (!verifier()) return;
    enregistrer(ou === 'pile' ? 'inbox' : 'unjour');
    setTitre('');
    setNote('');
    setAvecNote(false);
    setAjoutes((a) => ({ ...a, [ou]: a[ou] + 1 }));
    champ.current?.focus();
  }

  function planifierMaintenant() {
    if (!verifier()) return;
    aller({ nom: 'tri', ids: [enregistrer('inbox')] });
  }

  function creerListe() {
    if (!verifier()) return;
    const id = db.creerListe(titre);
    for (const ligne of articles.split('\n')) if (ligne.trim()) db.ajouterArticle(id, ligne);
    aller({ nom: 'liste', id, retour: { nom: 'agenda' } });
  }

  function valider() {
    if (mode === 'liste') creerListe();
    else ranger(mode === 'idee' ? 'idees' : 'pile');
  }

  return (
    <KeyboardAvoidingView style={S.ecran} behavior="height">
      <EnTete titre={TITRES[mode]} retour={() => aller({ nom: 'agenda' })} />
      <ScrollView contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        {/* Choix du genre d'ajout */}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {MODES.map((m) => {
            const actif = m.mode === mode;
            return (
              <Pressable
                key={m.mode}
                onPress={() => {
                  modeManuel.current = true;
                  setMode(m.mode);
                }}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 10,
                    borderRadius: 16,
                    backgroundColor: actif ? m.couleur : C.carte,
                    opacity: pressed ? 0.75 : 1,
                  },
                  OMBRE,
                ]}
              >
                <Text style={{ fontSize: 22 }}>{m.emoji}</Text>
                <Text style={{ fontSize: 12, fontWeight: '700', marginTop: 2, color: actif ? '#fff' : C.doux }}>{m.libelle}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Saisie */}
        <View style={[S.carte, { borderLeftWidth: 5, borderLeftColor: infoMode.couleur, gap: 8 }]}>
          <TextInput
            ref={champ}
            style={{ fontSize: 18, color: C.texte, minHeight: 56, textAlignVertical: 'top', padding: 0 }}
            placeholder={INDICES[mode]}
            placeholderTextColor={C.pale}
            value={titre}
            onChangeText={(t) => {
              setTitre(t);
              if (alerte) setAlerte(false);
              // « dentiste jeudi » → RDV, « penser à … » → Rappel, sinon Tâche
              if (!modeManuel.current) setMode(detecterType(t) ?? 'tache');
            }}
            autoFocus
            multiline
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={valider}
          />
          {mode === 'liste' ? (
            <TextInput
              style={[S.champ, { minHeight: 90, textAlignVertical: 'top', fontSize: 15 }]}
              placeholder={'Articles, un par ligne (facultatif)\nex. : vis\ncolle'}
              placeholderTextColor={C.pale}
              value={articles}
              onChangeText={setArticles}
              multiline
            />
          ) : avecNote ? (
            <TextInput
              style={[S.champ, { minHeight: 60, textAlignVertical: 'top', fontSize: 15 }]}
              placeholder="Détails (facultatif)"
              placeholderTextColor={C.pale}
              value={note}
              onChangeText={setNote}
              multiline
            />
          ) : (
            <Pressable onPress={() => setAvecNote(true)} hitSlop={8} style={{ alignSelf: 'flex-start' }}>
              <Text style={{ color: C.primaire, fontWeight: '600' }}>+ Ajouter un détail</Text>
            </Pressable>
          )}
        </View>

        {alerte && <Text style={{ color: C.danger, fontWeight: '600', marginTop: -6 }}>✍️ Écris d'abord quelque chose.</Text>}

        {suggestion?.jour && (
          <View style={[S.ligne, { backgroundColor: C.jauneClair, borderRadius: 12, padding: 10, marginTop: -4 }]}>
            <Text style={{ fontSize: 16 }}>✨</Text>
            <Text style={{ flex: 1, color: C.texte, fontSize: 13 }}>
              Date repérée : <Text style={{ fontWeight: '700' }}>{formatJourHeure(suggestion.jour, suggestion.heure)}</Text> — elle te sera
              proposée en planifiant.
            </Text>
          </View>
        )}

        {mode === 'liste' && (
          <Text style={[S.doux, { textAlign: 'center' }]}>Tu pourras ensuite ajouter des articles et la rattacher à une tâche.</Text>
        )}

        {ajoutes.pile + ajoutes.idees > 0 && (
          <View style={[S.ligne, { backgroundColor: C.succesClair, borderRadius: 12, padding: 10 }]}>
            <Text style={{ fontSize: 16 }}>✓</Text>
            <Text style={{ flex: 1, color: C.succes, fontSize: 13, fontWeight: '600' }}>
              {[ajoutes.pile > 0 && `${ajoutes.pile} dans la pile`, ajoutes.idees > 0 && `${ajoutes.idees} dans la boîte à idées`]
                .filter(Boolean)
                .join(' · ')}{' '}
              — tu peux en saisir un autre.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Actions : barre fixe en bas, toujours visible au-dessus du clavier */}
      <BarreBas
        actions={
          estType
            ? [
                { emoji: '🗓️', libelle: 'Planifier', onPress: planifierMaintenant, accent: true },
                { emoji: '📥', libelle: 'Pile (plus tard)', onPress: () => ranger('pile') },
                { emoji: '💡', libelle: 'Idée', onPress: () => ranger('idees') },
              ]
            : mode === 'idee'
              ? [
                  { emoji: '💡', libelle: 'Ranger dans les idées', onPress: () => ranger('idees'), accent: true },
                  { emoji: '📥', libelle: 'Plutôt dans la pile', onPress: () => ranger('pile') },
                ]
              : [{ emoji: '🛒', libelle: 'Créer la liste', onPress: creerListe, accent: true }]
        }
      />
    </KeyboardAvoidingView>
  );
}
