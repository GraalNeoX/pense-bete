// Écran principal : les 14 prochains jours + accès pile à planifier, boîte à idées, listes, ajout
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { cleJour, formatJour } from '../dates';
import { Aller } from '../navigation';
import { C, S } from '../theme';
import { Bouton, EnTete } from '../ui';

export default function Agenda({ aller }: { aller: Aller }) {
  const [evts, setEvts] = useState<cal.EvenementAffiche[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const nbBoite = db.compter('inbox');
  const nbUnJour = db.compter('unjour');

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      setEvts(await cal.prochains(14));
      setErreur(null);
    } catch (e: any) {
      setErreur(e?.message ?? String(e));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  // Regroupe par jour
  const groupes: { cle: string; jour: Date; items: cal.EvenementAffiche[] }[] = [];
  for (const e of evts ?? []) {
    const cle = cleJour(e.debut);
    let g = groupes.find((x) => x.cle === cle);
    if (!g) groupes.push((g = { cle, jour: e.debut, items: [] }));
    g.items.push(e);
  }

  return (
    <View style={S.ecran}>
      <EnTete
        titre="Pense-bête"
        droite={
          <Pressable onPress={() => aller({ nom: 'reglages' })} hitSlop={12}>
            <Text style={{ fontSize: 22 }}>⚙️</Text>
          </Pressable>
        }
      />
      <ScrollView
        contentContainerStyle={[S.contenu, { paddingBottom: 100 }]}
        refreshControl={<RefreshControl refreshing={chargement} onRefresh={charger} />}
      >
        {nbBoite > 0 && (
          <Bouton
            titre={`📥 Pile à planifier (${nbBoite})`}
            onPress={() => aller({ nom: 'tri', ids: db.parStatut('inbox').map((e) => e.id) })}
          />
        )}
        <View style={S.ligne}>
          <Bouton titre={`💡 Idées (${nbUnJour})`} variante="secondaire" onPress={() => aller({ nom: 'unjour' })} style={{ flex: 1 }} />
          <Bouton titre="🛒 Listes" variante="secondaire" onPress={() => aller({ nom: 'listes' })} style={{ flex: 1 }} />
        </View>
        <Bouton titre="📅 Ouvrir Google Agenda" variante="discret" onPress={() => cal.ouvrirGoogleAgenda()} />

        {erreur && <Text style={{ color: C.danger }}>{erreur}</Text>}
        {evts && evts.length === 0 && <Text style={S.doux}>Rien de prévu dans les 14 prochains jours.</Text>}

        {groupes.map((g) => (
          <View key={g.cle} style={{ gap: 6 }}>
            <Text style={[S.sousTitre, { marginTop: 8, textTransform: 'capitalize' }]}>{formatJour(g.jour)}</Text>
            {g.items.map((e) => (
              <Pressable
                key={e.id}
                onPress={() => e.evt.openInCalendar().catch(() => cal.ouvrirGoogleAgenda(e.debut))}
                style={({ pressed }) => [S.carte, S.ligne, { paddingVertical: 12, opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: e.couleur }} />
                <Text style={[S.doux, { width: 48 }]}>
                  {e.journee ? 'jour' : `${String(e.debut.getHours()).padStart(2, '0')}:${String(e.debut.getMinutes()).padStart(2, '0')}`}
                </Text>
                <Text
                  style={[S.texte, { flex: 1 }, e.titre.startsWith('✅') && { textDecorationLine: 'line-through', color: C.doux }]}
                  numberOfLines={2}
                >
                  {e.titre}
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>

      <Pressable
        onPress={() => aller({ nom: 'capture' })}
        style={({ pressed }) => ({
          position: 'absolute',
          right: 20,
          bottom: 28,
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: C.primaire,
          alignItems: 'center',
          justifyContent: 'center',
          elevation: 6,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: '#fff', fontSize: 34, lineHeight: 38 }}>+</Text>
      </Pressable>
    </View>
  );
}
