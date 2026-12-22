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
        <View style={[S.carte, { borderLeftWidth: 5, borderLeftColor: infoType(el.type).couleur }]}>
          <Text style={[S.texte, { fontSize: 19, fontWeight: '600' }]}>
            {infoType(el.type).emoji} {el.titre}
          </Text>
          {!!el.note && <Text style={S.doux}>{el.note}</Text>}
          {el.jour && <Text style={S.doux}>Prévue : {formatJour(depuisCle(el.jour))}{el.heure ? ` à ${el.heure}` : ''}</Text>}
        </View>

        {message ? (
          <>
            <View style={[S.carte, { alignItems: 'center' }]}>
              <Text style={[S.sousTitre, { textAlign: 'center' }]}>{message}</Text>
            </View>
            <Bouton titre="Voir l'agenda" onPress={() => aller({ nom: 'agenda' })} />
          </>
        ) : (
          <>
            <Bouton titre="💪 Je l'effectuerai aujourd'hui" onPress={aujourdhui} desactive={occupe} />
            <Text style={[S.doux, { textAlign: 'center', marginTop: -4 }]}>La notification reviendra ce soir</Text>
            <Bouton titre="✔ Tâche effectuée" variante="secondaire" onPress={effectuee} desactive={occupe} />
            <Bouton titre="↪ Repousser à plus tard" variante="secondaire" onPress={() => setRepousser((v) => !v)} desactive={occupe} />
            {repousser && (
              <View style={[S.carte, { gap: 8 }]}>
                <Bouton titre="Demain" variante="secondaire" onPress={() => repousserA(plusJours(new Date(), 1))} desactive={occupe} />
                <Bouton titre="Après-demain" variante="secondaire" onPress={() => repousserA(plusJours(new Date(), 2))} desactive={occupe} />
                <Bouton
                  titre="📆 Choisir une date…"
                  variante="secondaire"
                  onPress={async () => {
                    const d = await choisirDate(plusJours(new Date(), 1));
                    if (d) repousserA(d);
                  }}
                  desactive={occupe}
                />
              </View>
            )}
          </>
        )}
        {occupe && <Text style={[S.doux, { textAlign: 'center', color: C.doux }]}>…</Text>}
      </ScrollView>
    </View>
  );
}
