// Boîte à idées : éléments gardés sans date
import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import * as db from '../db';
import { Aller } from '../navigation';
import { S } from '../theme';
import { TYPES } from '../types';
import { Bouton, EnTete } from '../ui';

export default function UnJour({ aller }: { aller: Aller }) {
  const [liste, setListe] = useState(() => db.parStatut('unjour'));

  function supprimer(id: number, titre: string) {
    Alert.alert('Supprimer ?', `« ${titre} »`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          db.supprimer(id);
          setListe(db.parStatut('unjour'));
        },
      },
    ]);
  }

  function planifier(id: number) {
    db.modifier(id, { statut: 'inbox' });
    aller({ nom: 'tri', ids: [id] });
  }

  return (
    <View style={S.ecran}>
      <EnTete titre="Boîte à idées" retour={() => aller({ nom: 'agenda' })} />
      <ScrollView contentContainerStyle={S.contenu}>
        {liste.length === 0 && <Text style={S.doux}>La boîte à idées est vide.</Text>}
        {liste.map((e) => (
          <View key={e.id} style={[S.carte, { borderLeftWidth: 5, borderLeftColor: TYPES[e.type].couleur }]}>
            <Text style={[S.texte, { fontWeight: '600' }]}>
              {TYPES[e.type].emoji} {e.titre}
            </Text>
            {!!e.note && <Text style={S.doux}>{e.note}</Text>}
            <View style={S.ligne}>
              <Bouton titre="🗓️ Planifier" variante="secondaire" onPress={() => planifier(e.id)} />
              <Bouton titre="🗑" variante="danger" onPress={() => supprimer(e.id, e.titre)} />
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
