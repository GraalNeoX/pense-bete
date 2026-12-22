// Boîte à idées : éléments gardés sans date
import * as Clipboard from 'expo-clipboard';
import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import * as db from '../db';
import { Aller } from '../navigation';
import { C, S } from '../theme';
import { Bouton, EnTete, Vide } from '../ui';

const VIOLET = '#8E24AA';

function depuisQuand(iso: string): string {
  const jours = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (jours <= 0) return "Ajoutée aujourd'hui";
  if (jours === 1) return 'Ajoutée hier';
  if (jours < 30) return `Ajoutée il y a ${jours} jours`;
  const d = new Date(iso);
  return `Ajoutée le ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

export default function UnJour({ aller }: { aller: Aller }) {
  const [liste, setListe] = useState(() => db.parStatut('unjour'));
  const [copie, setCopie] = useState<number | null>(null);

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

  async function copier(id: number, titre: string, note: string) {
    await Clipboard.setStringAsync(note ? `${titre}\n${note}` : titre);
    setCopie(id);
    setTimeout(() => setCopie((c) => (c === id ? null : c)), 2000);
  }

  function ouvrirListe(id: number, titre: string) {
    const existante = db.listesDeElement(id)[0];
    aller({ nom: 'liste', id: existante?.id ?? db.creerListe(titre, id), retour: { nom: 'unjour' } });
  }

  function planifier(id: number) {
    db.modifier(id, { statut: 'inbox' });
    aller({ nom: 'tri', ids: [id] });
  }

  return (
    <View style={S.ecran}>
      <EnTete
        titre="Boîte à idées"
        sousTitre={liste.length === 0 ? undefined : liste.length === 1 ? '1 idée' : `${liste.length} idées`}
        retour={() => aller({ nom: 'agenda' })}
      />
      <ScrollView contentContainerStyle={S.contenu}>
        <Bouton titre="+ Nouvelle idée" variante="secondaire" onPress={() => aller({ nom: 'capture', versIdees: true })} />

        {liste.length === 0 && <Vide emoji="💡" titre="La boîte à idées est vide" texte="Note ici ce que tu veux garder sans date." />}

        {liste.map((e) => {
          const aListe = db.listesDeElement(e.id).length > 0;
          return (
            <View key={e.id} style={[S.carte, { borderLeftWidth: 5, borderLeftColor: VIOLET, gap: 10 }]}>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: C.texte }}>{e.titre}</Text>
                {!!e.note && <Text style={[S.texte, { color: C.doux }]}>{e.note}</Text>}
                <Text style={{ fontSize: 12, color: C.pale }}>{depuisQuand(e.creeLe)}</Text>
              </View>
              <View style={[S.ligne, { gap: 6 }]}>
                <Bouton titre="🗓️ Planifier" petit onPress={() => planifier(e.id)} style={{ flex: 1.3 }} />
                <Bouton
                  titre={copie === e.id ? '✓ Copié' : '📋 Copier'}
                  variante="secondaire"
                  petit
                  onPress={() => copier(e.id, e.titre, e.note)}
                  style={{ flex: 1 }}
                />
                <Bouton titre={aListe ? '🛒 ✓' : '🛒 +'} variante="secondaire" petit onPress={() => ouvrirListe(e.id, e.titre)} style={{ flex: 0.8 }} />
                <Bouton titre="🗑" variante="danger" petit onPress={() => supprimer(e.id, e.titre)} style={{ flex: 0.6 }} />
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}
