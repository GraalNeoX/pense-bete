// Toutes les listes de courses (indépendantes ou rattachées à une tâche / idée)
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as db from '../db';
import { Aller } from '../navigation';
import { C, S } from '../theme';
import { Bouton, EnTete, Progression, Vide } from '../ui';

const TURQUOISE = '#00838F';

export default function Listes({ aller }: { aller: Aller }) {
  const [listes] = useState(() => db.listes());
  const [nom, setNom] = useState('');

  function creer() {
    const id = db.creerListe(nom || 'Courses');
    aller({ nom: 'liste', id, retour: { nom: 'listes' } });
  }

  return (
    <View style={S.ecran}>
      <EnTete
        titre="Listes"
        sousTitre={listes.length === 0 ? undefined : listes.length === 1 ? '1 liste' : `${listes.length} listes`}
        retour={() => aller({ nom: 'agenda' })}
      />
      <ScrollView contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        <View style={[S.carte, { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingLeft: 14, paddingRight: 10 }]}>
          <Text style={{ fontSize: 20 }}>🛒</Text>
          <TextInput
            style={{ flex: 1, fontSize: 16, color: C.texte, paddingVertical: 6 }}
            placeholder="Nouvelle liste (ex. Courses maison)"
            placeholderTextColor={C.pale}
            value={nom}
            onChangeText={setNom}
            returnKeyType="done"
            onSubmitEditing={creer}
          />
          <Bouton titre="Créer" petit onPress={creer} />
        </View>

        {listes.length === 0 && <Vide emoji="🛒" titre="Aucune liste pour l'instant" texte="Crée une liste indépendante ou rattachée à une tâche." />}

        {listes.map((l) => {
          const fini = l.total > 0 && l.coches === l.total;
          return (
            <Pressable
              key={l.id}
              onPress={() => aller({ nom: 'liste', id: l.id, retour: { nom: 'listes' } })}
              style={({ pressed }) => [S.carte, { borderLeftWidth: 5, borderLeftColor: TURQUOISE, gap: 8, opacity: pressed ? 0.75 : 1 }]}
            >
              <View style={[S.ligne, { justifyContent: 'space-between' }]}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: C.texte, flex: 1 }} numberOfLines={1}>
                  {l.nom}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: fini ? C.succes : C.doux }}>
                  {fini ? '✓ Terminée' : `${l.coches}/${l.total}`}
                </Text>
              </View>
              <Progression valeur={l.total ? l.coches / l.total : 0} couleur={fini ? C.succes : TURQUOISE} />
              {l.titreElement && <Text style={S.doux}>🔗 {l.titreElement}</Text>}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
