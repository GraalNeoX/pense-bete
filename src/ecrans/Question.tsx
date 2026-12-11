// À l'ouverture : "On planifie maintenant ?"
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import * as db from '../db';
import { Aller } from '../navigation';
import { S } from '../theme';
import { infoType } from '../types';
import { Bouton } from '../ui';

export default function Question({ aller }: { aller: Aller }) {
  const elements = db.parStatut('inbox');
  const n = elements.length;
  return (
    <View style={[S.ecran, { justifyContent: 'center' }]}>
      <ScrollView contentContainerStyle={[S.contenu, { flexGrow: 1, justifyContent: 'center' }]}>
        <Text style={{ fontSize: 48, textAlign: 'center' }}>📥</Text>
        <Text style={[S.titre, { textAlign: 'center' }]}>
          {n === 1 ? '1 élément à planifier' : `${n} éléments à planifier`}
        </Text>
        <View style={S.carte}>
          {elements.slice(0, 6).map((e) => (
            <Text key={e.id} style={S.texte} numberOfLines={1}>
              {infoType(e.type).emoji} {e.titre}
            </Text>
          ))}
          {n > 6 && <Text style={S.doux}>… et {n - 6} autre(s)</Text>}
        </View>
        <Bouton titre="Planifier maintenant" onPress={() => aller({ nom: 'tri', ids: elements.map((e) => e.id) })} />
        <Bouton titre="Plus tard, voir l'agenda" variante="discret" onPress={() => aller({ nom: 'agenda' })} />
      </ScrollView>
    </View>
  );
}
