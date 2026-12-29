// Tri guidé : les éléments de la pile, un par un
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { analyserTexte, detecterType, formatJourHeure, Heure, texteHeure } from '../dates';
import { Aller } from '../navigation';
import { majRappelTri } from '../notifications';
import { choisirHeure } from '../pickers';
import { C, S } from '../theme';
import { Element, infoType, LIBELLES_REPETITION, ORDRE_TYPES, Repetition, TYPES, TypeAjout } from '../types';
import { BarreBas, Bouton, ChoixJour, EnTete, Progression, Puce, Section } from '../ui';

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
  // Ce que l'utilisateur a choisi lui-même n'est plus modifié automatiquement d'après le texte
  const manuel = useRef({ type: false, horaire: false, heure: false });
  const typeDeBase = useRef<TypeAjout>('tache');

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
        manuel.current = { type: false, horaire: false, heure: false };
        typeDeBase.current = TYPES[e.type] ? e.type : 'tache';
        setType(detecterType(e.titre) ?? typeDeBase.current);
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

  // Présélection mise à jour pendant que le texte est modifié
  useEffect(() => {
    if (!el) return;
    if (!manuel.current.type) setType(detecterType(titre) ?? typeDeBase.current);
    if (!manuel.current.horaire) setAvecHeure(!!suggestion?.heure);
    if (!manuel.current.heure) setHeure(suggestion?.heure ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [titre]);

  const choisirType = (t: TypeAjout) => {
    manuel.current.type = true;
    setType(t);
  };
  const choisirHoraire = (v: boolean) => {
    manuel.current.horaire = true;
    setAvecHeure(v);
  };
  const choisirHeureRapide = (h: Heure) => {
    manuel.current.heure = true;
    setHeure(h);
  };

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
    if (h) choisirHeureRapide(h);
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
        <ScrollView contentContainerStyle={[S.contenu, { flexGrow: 1, justifyContent: 'center', gap: 18 }]}>
          <View style={{ alignItems: 'center', gap: 10 }}>
            <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: C.succesClair, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 48 }}>👍</Text>
            </View>
            <Text style={[S.titre, { textAlign: 'center' }]}>Tri terminé</Text>
            <Text style={[S.doux, { textAlign: 'center', fontSize: 15 }]}>
              {traites === 0 ? 'Rien à trier.' : traites === 1 ? '1 pense-bête trié.' : `${traites} pense-bêtes triés.`}
              {reste > 0 ? `\n${reste} passé(s), toujours dans la pile.` : ''}
            </Text>
          </View>
          <Bouton titre="Voir l'agenda" onPress={() => aller({ nom: 'agenda' })} />
        </ScrollView>
      </View>
    );
  }

  const info = infoType(type);
  const besoinHeure = info.heureObligatoire || avecHeure;
  const nbListes = db.listesDeElement(el.id).length;
  const heurePerso = heure && !HEURES_RAPIDES.some((r) => memeHeure(r.heure, heure));

  return (
    <View style={S.ecran}>
      <EnTete
        titre="À planifier"
        sousTitre={ids.length > 1 ? `${index + 1} sur ${ids.length}` : undefined}
        retour={() => aller({ nom: 'agenda' })}
      />
      {ids.length > 1 && (
        <View style={{ paddingHorizontal: 16, marginBottom: 4 }}>
          <Progression valeur={index / ids.length} />
        </View>
      )}
      <ScrollView contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        {/* L'élément */}
        <View style={[S.carte, { borderLeftWidth: 5, borderLeftColor: info.couleur }]}>
          <TextInput style={{ fontSize: 20, fontWeight: '700', color: C.texte, padding: 0 }} value={titre} onChangeText={setTitre} multiline />
          {!!el.note && <Text style={[S.texte, { color: C.doux }]}>{el.note}</Text>}
          <View style={S.enveloppe}>
            {ORDRE_TYPES.map((t) => (
              <Puce key={t} texte={`${TYPES[t].emoji} ${TYPES[t].libelle}`} actif={type === t} couleur={TYPES[t].couleur} onPress={() => choisirType(t)} />
            ))}
            <Puce texte={nbListes ? '🛒 Liste ✓' : '🛒 + Liste'} couleur="#00838F" actif={nbListes > 0} onPress={ouvrirListe} />
          </View>
        </View>

        {suggestion?.jour && (
          <Pressable
            onPress={() => planifierLe(suggestion.jour!, suggestion.heure)}
            disabled={occupe}
            style={({ pressed }) => [S.ligne, { backgroundColor: C.jauneClair, borderRadius: 14, padding: 14, opacity: pressed ? 0.75 : 1 }]}
          >
            <Text style={{ fontSize: 20 }}>✨</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, color: C.doux }}>Date repérée dans le texte</Text>
              <Text style={{ fontSize: 16, fontWeight: '700', color: C.texte }}>{formatJourHeure(suggestion.jour, suggestion.heure)}</Text>
            </View>
            <Text style={{ fontWeight: '700', color: C.primaire }}>Valider ›</Text>
          </Pressable>
        )}

        {/* Réglages de planification */}
        <View style={[S.carte, { gap: 16 }]}>
          {!info.heureObligatoire && (
            <Section titre="Horaire">
              <View style={S.enveloppe}>
                <Puce texte="Toute la journée" actif={!avecHeure} onPress={() => choisirHoraire(false)} />
                <Puce texte="À une heure précise" actif={avecHeure} onPress={() => choisirHoraire(true)} />
              </View>
            </Section>
          )}

          {besoinHeure && (
            <Section titre="Heure">
              <View style={S.enveloppe}>
                {HEURES_RAPIDES.map((r) => (
                  <Puce key={r.libelle} texte={r.libelle} actif={memeHeure(r.heure, heure)} onPress={() => choisirHeureRapide(r.heure)} />
                ))}
                <Puce texte={heurePerso ? `⏱ ${texteHeure(heure!)}` : '⏱ Autre…'} actif={!!heurePerso} onPress={autreHeure} />
              </View>
            </Section>
          )}

          {type === 'rdv' && (
            <Section titre="Durée">
              <View style={S.enveloppe}>
                {DUREES.map((d) => (
                  <Puce key={d.min} texte={d.libelle} actif={duree === d.min} onPress={() => setDuree(d.min)} />
                ))}
              </View>
            </Section>
          )}

          <Section titre="Répéter">
            <View style={S.enveloppe}>
              <Puce texte="Non" actif={repetition === null} onPress={() => setRepetition(null)} />
              {(Object.keys(LIBELLES_REPETITION) as Repetition[]).map((r) => (
                <Puce key={r} texte={LIBELLES_REPETITION[r]} actif={repetition === r} onPress={() => setRepetition(r)} />
              ))}
            </View>
          </Section>
        </View>

        {/* Choix du jour = planification */}
        <Section titre="Quel jour ?">
          <ChoixJour onJour={(d) => planifierLe(d)} />
        </Section>

        {/* Autres choix */}
      </ScrollView>

      {/* Autres choix : barre fixe en bas de l'écran */}
      <BarreBas
        actions={[
          { emoji: '💡', libelle: 'Idées', onPress: () => action('unjour') },
          { emoji: '✔️', libelle: 'Fait', onPress: () => action('fait') },
          { emoji: '⏭️', libelle: 'Passer', onPress: () => setIndex((i) => i + 1) },
          { emoji: '🗑️', libelle: 'Supprimer', onPress: supprimer, danger: true },
        ]}
      />
    </View>
  );
}
