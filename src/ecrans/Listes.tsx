// Toutes les listes de courses (indépendantes ou rattachées à une tâche / idée)
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as db from '../db';
import { Aller } from '../navigation';
import { C, S } from '../theme';
import { Bouton, EnTete } from '../ui';

export default function Listes({ aller }: { aller: Aller }) {
  const [listes] = useState(() => db.listes());
  const [nom, setNom] = useState('');

  function creer() {
    const id = db.creerListe(nom || 'Courses');
    aller({ nom: 'liste', id, retour: { nom: 'listes' } });
  }

  return (
    <View style={S.ecran}>
      <EnTete titre="🛒 Listes" retour={() => aller({ nom: 'agenda' })} />
      <ScrollView contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        <View style={S.ligne}>
          <TextInput
            style={[S.champ, { flex: 1 }]}
            placeholder="Nouvelle liste (ex. Courses maison)"
            placeholderTextColor={C.doux}
            value={nom}
            onChangeText={setNom}
            returnKeyType="done"
            onSubmitEditing={creer}
          />
          <Bouton titre="Créer" onPress={creer} />
        </View>

        {listes.length === 0 && <Text style={S.doux}>Aucune liste pour l'instant.</Text>}

        {listes.map((l) => (
          <Pressable
            key={l.id}
            onPress={() => aller({ nom: 'liste', id: l.id, retour: { nom: 'listes' } })}
            style={({ pressed }) => [S.carte, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View style={[S.ligne, { justifyContent: 'space-between' }]}>
              <Text style={[S.texte, { fontWeight: '600', flex: 1 }]} numberOfLines={1}>
                🛒 {l.nom}
              </Text>
              <Text style={S.doux}>
                {l.coches}/{l.total}
              </Text>
            </View>
            {l.titreElement && <Text style={S.doux}>🔗 {l.titreElement}</Text>}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
