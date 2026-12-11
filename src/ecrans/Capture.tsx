// Saisie rapide d'une pensée
import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import * as db from '../db';
import { Aller } from '../navigation';
import { majRappelTri } from '../notifications';
import { C, S } from '../theme';
import { ORDRE_TYPES, TYPES, TypeAjout } from '../types';
import { Bouton, EnTete, Puce } from '../ui';

export default function Capture({
  aller,
  typeInitial,
  versIdees,
  texteInitial,
}: {
  aller: Aller;
  typeInitial?: TypeAjout;
  /** Ouvert depuis le bouton 💡 du widget : "Entrée" range dans la boîte à idées */
  versIdees?: boolean;
  /** Texte reçu par "Partager vers Pense-bête" */
  texteInitial?: string;
}) {
  const [type, setType] = useState<TypeAjout>(typeInitial ?? 'tache');
  const [titre, setTitre] = useState(texteInitial ?? '');
  const [note, setNote] = useState('');
  const [avecNote, setAvecNote] = useState(false);
  const [ajoutes, setAjoutes] = useState({ pile: 0, idees: 0 });

  const valide = titre.trim().length > 0;

  function enregistrer(statut: 'inbox' | 'unjour' = 'inbox'): number {
    const id = db.ajouter(type, titre, note, statut);
    majRappelTri();
    return id;
  }

  /** Ajoute sans quitter l'écran, pour enchaîner plusieurs saisies */
  function ranger(ou: 'pile' | 'idees') {
    if (!valide) return;
    enregistrer(ou === 'pile' ? 'inbox' : 'unjour');
    setTitre('');
    setNote('');
    setAvecNote(false);
    setAjoutes((a) => ({ ...a, [ou]: a[ou] + 1 }));
  }

  function planifierMaintenant() {
    if (!valide) return;
    const id = enregistrer();
    aller({ nom: 'tri', ids: [id] });
  }

  return (
    <KeyboardAvoidingView style={S.ecran} behavior="height">
      <EnTete titre={versIdees ? 'Nouvelle idée' : 'Nouvel ajout'} retour={() => aller({ nom: 'agenda' })} />
      <ScrollView contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        <View style={S.enveloppe}>
          {ORDRE_TYPES.map((t) => (
            <Puce
              key={t}
              texte={`${TYPES[t].emoji} ${TYPES[t].libelle}`}
              actif={type === t}
              couleur={TYPES[t].couleur}
              onPress={() => setType(t)}
            />
          ))}
        </View>

        <TextInput
          style={[S.champ, { minHeight: 70, textAlignVertical: 'top' }]}
          placeholder={versIdees ? 'Ton idée…' : 'À quoi penses-tu ? (ex. appeler le garage jeudi 10h)'}
          placeholderTextColor={C.doux}
          value={titre}
          onChangeText={setTitre}
          autoFocus
          multiline
          returnKeyType="done"
          submitBehavior="submit"
          onSubmitEditing={() => ranger(versIdees ? 'idees' : 'pile')}
        />

        {avecNote ? (
          <TextInput
            style={[S.champ, { minHeight: 60, textAlignVertical: 'top' }]}
            placeholder="Détails (facultatif)"
            placeholderTextColor={C.doux}
            value={note}
            onChangeText={setNote}
            multiline
          />
        ) : (
          <Bouton titre="+ Ajouter un détail" variante="discret" onPress={() => setAvecNote(true)} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
        )}

        <View style={S.ligne}>
          <Bouton titre={'🗓️\nPlanifier'} onPress={planifierMaintenant} desactive={!valide} style={{ flex: 1 }} />
          <Bouton titre={'📥\nPile'} variante="secondaire" onPress={() => ranger('pile')} desactive={!valide} style={{ flex: 1 }} />
          <Bouton titre={'💡\nIdées'} variante="secondaire" onPress={() => ranger('idees')} desactive={!valide} style={{ flex: 1 }} />
        </View>
        <Text style={[S.doux, { textAlign: 'center' }]}>
          Planifier maintenant · Pile à planifier plus tard · Boîte à idées
        </Text>

        {ajoutes.pile + ajoutes.idees > 0 && (
          <Text style={[S.doux, { textAlign: 'center', color: C.succes }]}>
            {[
              ajoutes.pile > 0 && `${ajoutes.pile} dans la pile`,
              ajoutes.idees > 0 && `${ajoutes.idees} dans la boîte à idées`,
            ]
              .filter(Boolean)
              .join(', ')}{' '}
            ✓ — tu peux en saisir un autre.
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
