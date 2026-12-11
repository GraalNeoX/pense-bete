// Tâches dont la date est passée : fait / reporter / abandonner
import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { cleJour, depuisCle, formatJour, lireHeure } from '../dates';
import { S } from '../theme';
import { Element, infoType } from '../types';
import { Bouton, ChoixJour, EnTete } from '../ui';

export default function Retard({ onTermine }: { onTermine: () => void }) {
  const [liste, setListe] = useState<Element[]>(() => db.enRetard(cleJour(new Date())));
  const [ouvert, setOuvert] = useState<number | null>(null);
  const [occupe, setOccupe] = useState(false);

  async function faire(el: Element, f: () => Promise<void>) {
    if (occupe) return;
    setOccupe(true);
    try {
      await f();
      setListe((l) => l.filter((x) => x.id !== el.id));
      setOuvert(null);
    } catch (e: any) {
      Alert.alert('Erreur', e?.message ?? String(e));
    } finally {
      setOccupe(false);
    }
  }

  return (
    <View style={S.ecran}>
      <EnTete titre="Pas encore fait ?" />
      <ScrollView contentContainerStyle={S.contenu}>
        {liste.length === 0 ? (
          <View style={[S.carte, { alignItems: 'center' }]}>
            <Text style={{ fontSize: 40 }}>🎉</Text>
            <Text style={S.sousTitre}>Tout est à jour.</Text>
          </View>
        ) : (
          <Text style={S.doux}>Ces éléments étaient prévus avant aujourd'hui.</Text>
        )}

        {liste.map((el) => (
          <View key={el.id} style={[S.carte, { borderLeftWidth: 5, borderLeftColor: infoType(el.type).couleur }]}>
            <Text style={[S.texte, { fontSize: 17, fontWeight: '600' }]}>
              {infoType(el.type).emoji} {el.titre}
            </Text>
            <Text style={S.doux}>Prévu : {el.jour ? formatJour(depuisCle(el.jour)) : '?'}</Text>
            <View style={S.enveloppe}>
              <Bouton titre="✔ Fait" onPress={() => faire(el, () => cal.marquerFait(el))} desactive={occupe} />
              <Bouton titre="↪ Reporter" variante="secondaire" onPress={() => setOuvert(ouvert === el.id ? null : el.id)} />
              <Bouton
                titre="✖ Abandonner"
                variante="danger"
                onPress={() => faire(el, () => cal.abandonner(el))}
                desactive={occupe}
              />
            </View>
            {ouvert === el.id && (
              <ChoixJour
                onJour={(jour) => faire(el, () => cal.reporter(el, { jour, heure: lireHeure(el.heure), dureeMin: el.dureeMin }))}
              />
            )}
          </View>
        ))}

        <Bouton titre={liste.length === 0 ? 'Continuer' : 'Plus tard'} variante={liste.length === 0 ? 'primaire' : 'discret'} onPress={onTermine} />
      </ScrollView>
    </View>
  );
}
