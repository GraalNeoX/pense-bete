// À l'ouverture : "On planifie maintenant ?"
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as db from '../db';
import { Aller } from '../navigation';
import { C, S } from '../theme';
import { infoType } from '../types';
import { Bouton } from '../ui';

export default function Question({ aller }: { aller: Aller }) {
  const elements = db.parStatut('inbox');
  const n = elements.length;
  return (
    <View style={S.ecran}>
      <ScrollView contentContainerStyle={[S.contenu, { flexGrow: 1, justifyContent: 'center', gap: 18 }]}>
        <View style={{ alignItems: 'center', gap: 10 }}>
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: C.jauneClair, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 48 }}>📥</Text>
          </View>
          <Text style={[S.titre, { textAlign: 'center' }]}>{n === 1 ? '1 pense-bête à planifier' : `${n} pense-bêtes à planifier`}</Text>
          <Text style={[S.doux, { textAlign: 'center', fontSize: 15 }]}>On leur trouve une place dans l'agenda ?</Text>
        </View>

        <View style={[S.carte, { gap: 10 }]}>
          {elements.slice(0, 6).map((e) => (
            <View key={e.id} style={S.ligne}>
              <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: infoType(e.type).couleur }} />
              <Text style={[S.texte, { flex: 1 }]} numberOfLines={1}>
                {infoType(e.type).emoji} {e.titre}
              </Text>
            </View>
          ))}
          {n > 6 && <Text style={S.doux}>… et {n - 6} autre(s)</Text>}
        </View>

        <View style={{ gap: 8 }}>
          <Bouton titre="🗓️ Planifier maintenant" onPress={() => aller({ nom: 'tri', ids: elements.map((e) => e.id) })} />
          <Bouton titre="Plus tard, voir l'agenda" variante="discret" onPress={() => aller({ nom: 'agenda' })} />
        </View>
      </ScrollView>
    </View>
  );
}
