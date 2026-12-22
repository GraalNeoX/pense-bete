// Ouvert en touchant la notification d'une tâche : aujourd'hui / effectuée / repousser
import React, { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { depuisCle, formatJour, lireHeure, plusJours } from '../dates';
import { Aller } from '../navigation';
import { annulerRelances, notifPonctuelle, relancerCeSoir, retirerNotifsAffichees } from '../notifications';
import { choisirDate } from '../pickers';
import { C, S } from '../theme';
import { infoType } from '../types';
import { Bouton, EnTete } from '../ui';

export default function TacheDuJour({ id, aller }: { id: number; aller: Aller }) {
  const el = db.lire(id);
  const [repousser, setRepousser] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!el) {
    return (
      <View style={S.ecran}>
        <EnTete titre="Tâche introuvable" retour={() => aller({ nom: 'agenda' })} />
      </View>
    );
  }

  async function faire(f: () => Promise<string>) {
    if (occupe) return;
    setOccupe(true);
    try {
      retirerNotifsAffichees(el!.id); // sans attendre
      setMessage(await f());
    } catch (e: any) {
      Alert.alert('Erreur', e?.message ?? String(e));
    } finally {
      setOccupe(false);
    }
  }

  const aujourdhui = () =>
    faire(async () => {
      const quand = await relancerCeSoir(el);
      return `D'accord ! Je te le redemande à ${quand.getHours()} h ${String(quand.getMinutes()).padStart(2, '0')}.`;
    });

  const effectuee = () =>
    faire(async () => {
      if (el.repetition) await annulerRelances(el.id); // tâche répétée : la série continue
      else await cal.marquerFait(el);
      return 'Bravo, tâche effectuée ✅';
    });

  const repousserA = (jour: Date) =>
    faire(async () => {
      if (el.repetition) {
        // Tâche répétée : on ne déplace pas la série, juste un rappel ponctuel ce jour-là
        await annulerRelances(el.id);
        const h = lireHeure(el.heure) ?? { h: 9, m: 0 };
        await notifPonctuelle(el, new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), h.h, h.m));
      } else {
        await cal.reporter(el, { jour, heure: lireHeure(el.heure), dureeMin: el.dureeMin });
      }
      return `Repoussée à ${formatJour(jour).toLowerCase()}.`;
    });

  return (
    <View style={S.ecran}>
      <EnTete titre="Ta tâche du jour" retour={() => aller({ nom: 'agenda' })} />
      <ScrollView contentContainerStyle={S.contenu}>
        <View style={[S.carte, { borderLeftWidth: 5, borderLeftColor: infoType(el.type).couleur, gap: 6 }]}>
          <Text style={{ fontSize: 20, fontWeight: '800', color: C.texte }}>
            {infoType(el.type).emoji} {el.titre}
          </Text>
          {!!el.note && <Text style={[S.texte, { color: C.doux }]}>{el.note}</Text>}
          {el.jour && (
            <Text style={{ fontSize: 13, color: C.doux }}>
              📅 {formatJour(depuisCle(el.jour))}
              {el.heure ? ` à ${el.heure}` : ''}
            </Text>
          )}
        </View>

        {message ? (
          <>
            <View style={[S.carte, { alignItems: 'center', paddingVertical: 24, backgroundColor: C.succesClair }]}>
              <Text style={[S.sousTitre, { textAlign: 'center', color: C.succes }]}>{message}</Text>
            </View>
            <Bouton titre="Voir l'agenda" onPress={() => aller({ nom: 'agenda' })} />
          </>
        ) : (
          <View style={{ gap: 10 }}>
            <Bouton titre="💪 Je l'effectuerai aujourd'hui" sousTitre="la notification reviendra ce soir" onPress={aujourdhui} desactive={occupe} />
            <Bouton titre="✔ Tâche effectuée" variante="succes" onPress={effectuee} desactive={occupe} />
            <Bouton titre="↪ Repousser à plus tard" variante="secondaire" onPress={() => setRepousser((v) => !v)} desactive={occupe} />
            {repousser && (
              <View style={[S.ligne, { gap: 6 }]}>
                <Bouton titre="Demain" variante="secondaire" petit onPress={() => repousserA(plusJours(new Date(), 1))} desactive={occupe} style={{ flex: 1 }} />
                <Bouton titre="Après-demain" variante="secondaire" petit onPress={() => repousserA(plusJours(new Date(), 2))} desactive={occupe} style={{ flex: 1.3 }} />
                <Bouton
                  titre="📆 Date…"
                  variante="secondaire"
                  petit
                  style={{ flex: 1 }}
                  onPress={async () => {
                    const d = await choisirDate(plusJours(new Date(), 1));
                    if (d) repousserA(d);
                  }}
                  desactive={occupe}
                />
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
