// Tri guidé : les éléments de la pile, un par un
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { analyserTexte, formatJourHeure, Heure, texteHeure } from '../dates';
import { Aller } from '../navigation';
import { majRappelTri } from '../notifications';
import { choisirHeure } from '../pickers';
import { C, S } from '../theme';
import { Element, infoType, LIBELLES_REPETITION, ORDRE_TYPES, Repetition, TYPES, TypeAjout } from '../types';
import { Bouton, ChoixJour, EnTete, Puce } from '../ui';

const DUREES = [
  { libelle: '30 min', min: 30 },
  { libelle: '1 h', min: 60 },
  { libelle: '2 h', min: 120 },
  { libelle: '½ journée', min: 240 },
];

const HEURES_RAPIDES: { libelle: string; heure: Heure }[] = [
  { libelle: 'Matin 9 h', heure: { h: 9, m: 0 } },
  { libelle: 'Midi', heure: { h: 12, m: 0 } },
  { libelle: 'Après-midi 14 h', heure: { h: 14, m: 0 } },
  { libelle: 'Soir 20 h', heure: { h: 20, m: 0 } },
];

const memeHeure = (a: Heure | null, b: Heure | null) => !!a && !!b && a.h === b.h && a.m === b.m;

export default function Tri({ ids, aller }: { ids: number[]; aller: Aller }) {
  const [index, setIndex] = useState(0);
  const [el, setEl] = useState<Element | null>(null);
  const [titre, setTitre] = useState('');
  const [type, setType] = useState<TypeAjout>('tache');
  const [avecHeure, setAvecHeure] = useState(false);
  const [heure, setHeure] = useState<Heure | null>(null);
  const [duree, setDuree] = useState(60);
  const [repetition, setRepetition] = useState<Repetition | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [traites, setTraites] = useState(0);

  // Charge l'élément courant (en sautant ceux qui ne sont plus dans la pile)
  useEffect(() => {
    let i = index;
    while (i < ids.length) {
      const e = db.lire(ids[i]);
      if (e && e.statut === 'inbox') {
        if (i !== index) setIndex(i);
        const sugg = analyserTexte(e.titre);
        setEl(e);
        setTitre(e.titre);
        setType(TYPES[e.type] ? e.type : 'tache');
        setAvecHeure(!!sugg?.heure);
        setHeure(sugg?.heure ?? null);
        setDuree(60);
        setRepetition(null);
        return;
      }
      i++;
    }
    setEl(null);
  }, [index, ids]);

  const suggestion = useMemo(() => analyserTexte(titre), [titre]);

  function suivant() {
    setTraites((n) => n + 1);
    majRappelTri();
    setIndex((i) => i + 1);
  }

  /** Enregistre titre / type / répétition avant une action */
  function elementAJour(): Element {
    const t = titre.trim() || el!.titre;
    db.modifier(el!.id, { titre: t, type, repetition });
    return { ...el!, titre: t, type, repetition };
  }

  async function planifierLe(jour: Date, heureProposee?: Heure | null) {
    if (!el || occupe) return;
    const besoinHeure = TYPES[type].heureObligatoire || avecHeure || !!heureProposee;
    let h: Heure | null = null;
    if (besoinHeure) {
      h = heureProposee ?? heure ?? (await choisirHeure(suggestion?.heure ?? { h: 9, m: 0 }));
      if (!h) return; // annulé
    }
    const dureeMin = type === 'rdv' ? duree : type === 'rappel' ? 15 : 30;
    setOccupe(true);
    try {
      await cal.planifier(elementAJour(), { jour, heure: h, dureeMin });
      suivant();
    } catch (e: any) {
      Alert.alert('Impossible d’ajouter à l’agenda', e?.message ?? String(e));
    } finally {
      setOccupe(false);
    }
  }

  async function autreHeure() {
    const h = await choisirHeure(heure ?? { h: 9, m: 0 });
    if (h) setHeure(h);
  }

  function ouvrirListe() {
    const e = elementAJour();
    const existante = db.listesDeElement(e.id)[0];
    const id = existante?.id ?? db.creerListe(e.titre, e.id);
    aller({ nom: 'liste', id, retour: { nom: 'tri', ids } });
  }

  function action(statut: 'unjour' | 'fait') {
    elementAJour();
    db.modifier(el!.id, { statut });
    suivant();
  }

  function supprimer() {
    Alert.alert('Supprimer ?', `« ${el!.titre} »`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          db.supprimer(el!.id);
          suivant();
        },
      },
    ]);
  }

  // --- Fin du tri ---
  if (!el) {
    const reste = db.compter('inbox');
    return (
      <View style={S.ecran}>
        <EnTete titre="Tri terminé" />
        <View style={S.contenu}>
          <View style={[S.carte, { alignItems: 'center' }]}>
            <Text style={{ fontSize: 48 }}>👍</Text>
            <Text style={S.sousTitre}>
              {traites === 0 ? 'Rien à trier.' : traites === 1 ? '1 élément trié.' : `${traites} éléments triés.`}
            </Text>
            {reste > 0 && <Text style={S.doux}>{reste} élément(s) passé(s), toujours dans la pile.</Text>}
          </View>
          <Bouton titre="Voir l'agenda" onPress={() => aller({ nom: 'agenda' })} />
        </View>
      </View>
    );
  }

  const info = infoType(type);
  const restants = ids.length - index;
  const besoinHeure = info.heureObligatoire || avecHeure;
  const nbListes = db.listesDeElement(el.id).length;
  const heurePerso = heure && !HEURES_RAPIDES.some((r) => memeHeure(r.heure, heure));

  return (
    <View style={S.ecran}>
      <EnTete
        titre="À planifier"
        retour={() => aller({ nom: 'agenda' })}
        droite={<Text style={S.doux}>{restants > 1 ? `encore ${restants}` : 'dernier'}</Text>}
      />
      <ScrollView contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        <View style={[S.carte, { borderLeftWidth: 5, borderLeftColor: info.couleur }]}>
          <TextInput style={[S.texte, { fontSize: 19, fontWeight: '600', padding: 0 }]} value={titre} onChangeText={setTitre} multiline />
          {!!el.note && <Text style={S.doux}>{el.note}</Text>}
          <View style={S.enveloppe}>
            {ORDRE_TYPES.map((t) => (
              <Puce key={t} texte={`${TYPES[t].emoji} ${TYPES[t].libelle}`} actif={type === t} couleur={TYPES[t].couleur} onPress={() => setType(t)} />
            ))}
            <Puce texte={nbListes ? '🛒 Liste ✓' : '🛒 + Liste'} onPress={ouvrirListe} />
          </View>
        </View>

        {suggestion?.jour && (
          <Bouton
            titre={`✨ ${formatJourHeure(suggestion.jour, suggestion.heure)}`}
            onPress={() => planifierLe(suggestion.jour!, suggestion.heure)}
            desactive={occupe}
          />
        )}

        <Text style={S.sousTitre}>Quand ?</Text>

        {!info.heureObligatoire && (
          <View style={S.ligne}>
            <Puce texte="Toute la journée" actif={!avecHeure} onPress={() => setAvecHeure(false)} />
            <Puce texte="À une heure précise" actif={avecHeure} onPress={() => setAvecHeure(true)} />
          </View>
        )}

        {besoinHeure && (
          <View style={S.enveloppe}>
            {HEURES_RAPIDES.map((r) => (
              <Puce key={r.libelle} texte={r.libelle} actif={memeHeure(r.heure, heure)} onPress={() => setHeure(r.heure)} />
            ))}
            <Puce texte={heurePerso ? `⏱ ${texteHeure(heure!)}` : '⏱ Autre…'} actif={!!heurePerso} onPress={autreHeure} />
          </View>
        )}

        {type === 'rdv' && (
          <View style={S.enveloppe}>
            <Text style={[S.doux, { alignSelf: 'center' }]}>Durée :</Text>
            {DUREES.map((d) => (
              <Puce key={d.min} texte={d.libelle} actif={duree === d.min} onPress={() => setDuree(d.min)} />
            ))}
          </View>
        )}

        <View style={S.enveloppe}>
          <Text style={[S.doux, { alignSelf: 'center' }]}>Répéter :</Text>
          <Puce texte="Non" actif={repetition === null} onPress={() => setRepetition(null)} />
          {(Object.keys(LIBELLES_REPETITION) as Repetition[]).map((r) => (
            <Puce key={r} texte={LIBELLES_REPETITION[r]} actif={repetition === r} onPress={() => setRepetition(r)} />
          ))}
        </View>

        <ChoixJour onJour={(d) => planifierLe(d)} />

        <View style={{ height: 1, backgroundColor: C.bordure, marginVertical: 4 }} />

        <View style={S.enveloppe}>
          <Bouton titre="💡 Boîte à idées" variante="secondaire" onPress={() => action('unjour')} />
          <Bouton titre="✔ Déjà fait" variante="secondaire" onPress={() => action('fait')} />
          <Bouton titre="⏭ Passer" variante="secondaire" onPress={() => setIndex((i) => i + 1)} />
          <Bouton titre="🗑 Supprimer" variante="danger" onPress={supprimer} />
        </View>
      </ScrollView>
    </View>
  );
}
