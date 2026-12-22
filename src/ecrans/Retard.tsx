// Pense-bêtes loupés : tâches et rappels dont le jour est passé sans être validés
import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { cleJour, depuisCle, formatJour, lireHeure } from '../dates';
import { majRappelTri } from '../notifications';
import { C, S } from '../theme';
import { Element, infoType } from '../types';
import { Bouton, ChoixJour, EnTete, Vide } from '../ui';

export default function Retard({ onTermine, depuisAccueil }: { onTermine: () => void; depuisAccueil?: boolean }) {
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
      majRappelTri();
    } catch (e: any) {
      Alert.alert('Erreur', e?.message ?? String(e));
    } finally {
      setOccupe(false);
    }
  }

  function abandonner(el: Element) {
    Alert.alert('Abandonner ?', `« ${el.titre} » sera supprimé de l'agenda.`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Abandonner', style: 'destructive', onPress: () => faire(el, () => cal.abandonner(el)) },
    ]);
  }

  return (
    <View style={S.ecran}>
      <EnTete
        titre="Pense-bêtes loupés"
        sousTitre={liste.length ? (liste.length === 1 ? '1 à traiter' : `${liste.length} à traiter`) : undefined}
        retour={depuisAccueil ? onTermine : undefined}
      />
      <ScrollView contentContainerStyle={S.contenu}>
        {liste.length === 0 ? (
          <Vide emoji="🎉" titre="Rien de loupé" texte="Tout est à jour." />
        ) : (
          <View style={[S.ligne, { backgroundColor: C.dangerClair, borderRadius: 14, padding: 12 }]}>
            <Text style={{ fontSize: 18 }}>⚠️</Text>
            <Text style={{ flex: 1, color: C.danger, fontSize: 13 }}>
              Prévus avant aujourd'hui et pas encore validés. Choisis pour chacun ce que tu veux en faire.
            </Text>
          </View>
        )}

        {liste.map((el) => (
          <View key={el.id} style={[S.carte, { borderLeftWidth: 5, borderLeftColor: infoType(el.type).couleur }]}>
            <View style={{ gap: 4 }}>
              <Text style={{ fontSize: 17, fontWeight: '700', color: C.texte }}>
                {infoType(el.type).emoji} {el.titre}
              </Text>
              {!!el.note && <Text style={[S.texte, { color: C.doux }]}>{el.note}</Text>}
              <Text style={{ fontSize: 13, color: C.danger, fontWeight: '600' }}>
                Prévu {el.jour ? formatJour(depuisCle(el.jour)).toLowerCase() : '?'}
                {el.heure ? ` à ${el.heure}` : ''}
              </Text>
            </View>
            <View style={[S.ligne, { gap: 6 }]}>
              <Bouton titre="✔ Fait" variante="succes" petit onPress={() => faire(el, () => cal.marquerFait(el))} desactive={occupe} style={{ flex: 1 }} />
              <Bouton
                titre="↪ Replanifier"
                petit
                onPress={() => setOuvert(ouvert === el.id ? null : el.id)}
                desactive={occupe}
                style={{ flex: 1.4 }}
              />
            </View>
            <View style={[S.ligne, { gap: 6 }]}>
              <Bouton titre="📥 Pile" variante="secondaire" petit onPress={() => faire(el, () => cal.retirerDeLAgenda(el, 'inbox'))} desactive={occupe} style={{ flex: 1 }} />
              <Bouton titre="💡 Idées" variante="secondaire" petit onPress={() => faire(el, () => cal.retirerDeLAgenda(el, 'unjour'))} desactive={occupe} style={{ flex: 1 }} />
              <Bouton titre="✖ Abandonner" variante="danger" petit onPress={() => abandonner(el)} desactive={occupe} style={{ flex: 1.2 }} />
            </View>
            {ouvert === el.id && (
              <View style={{ gap: 6 }}>
                <Text style={S.doux}>
                  Nouveau jour{el.heure ? ` (même heure : ${el.heure})` : ''} :
                </Text>
                <ChoixJour
                  onJour={(jour) => faire(el, () => cal.reporter(el, { jour, heure: lireHeure(el.heure), dureeMin: el.dureeMin }))}
                />
              </View>
            )}
          </View>
        ))}

        <Bouton
          titre={depuisAccueil ? "Retour à l'agenda" : liste.length === 0 ? 'Continuer' : 'Plus tard'}
          variante={liste.length === 0 || depuisAccueil ? 'primaire' : 'discret'}
          onPress={onTermine}
        />
        {!depuisAccueil && liste.length > 0 && (
          <Text style={[S.doux, { textAlign: 'center' }]}>Tu les retrouveras depuis l'écran d'accueil.</Text>
        )}
      </ScrollView>
    </View>
  );
}
