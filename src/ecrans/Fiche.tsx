// Fiche d'un pense-bête planifié, ouverte depuis l'accueil : modifier, replanifier, retirer de l'agenda
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { depuisCle, formatJourHeure, Heure, lireHeure, texteHeure } from '../dates';
import { Aller } from '../navigation';
import { choisirHeure } from '../pickers';
import { C, S } from '../theme';
import { Element, infoType, LIBELLES_REPETITION } from '../types';
import { Bouton, ChoixJour, Puce, Section } from '../ui';

export default function Fiche({
  element,
  evenement,
  onFermer,
  aller,
}: {
  element: Element | null;
  evenement: cal.EvenementAffiche | null;
  /** Appelé à la fermeture ; `modifie` = l'agenda doit être rechargé */
  onFermer: (modifie: boolean) => void;
  aller: Aller;
}) {
  const [titre, setTitre] = useState('');
  const [note, setNote] = useState('');
  const [heure, setHeure] = useState<Heure | null>(null);
  const [replanifier, setReplanifier] = useState(false);

  useEffect(() => {
    if (!element) return;
    setTitre(element.titre);
    setNote(element.note);
    setHeure(lireHeure(element.heure));
    setReplanifier(false);
  }, [element]);

  if (!element) return null;
  const el = element;
  const info = infoType(el.type);
  const fait = el.statut === 'fait' || !!evenement?.titre.startsWith('✅');
  const texteModifie = titre.trim() !== el.titre || note.trim() !== el.note;
  const heureObligatoire = info.heureObligatoire;
  const nbListes = db.listesDeElement(el.id).length;

  const fermer = (modifie = false) => onFermer(modifie);

  async function action(f: () => Promise<void>) {
    try {
      await f();
      fermer(true);
    } catch (e: any) {
      Alert.alert('Erreur', e?.message ?? String(e));
    }
  }

  async function changerHeure() {
    const h = await choisirHeure(heure ?? { h: 9, m: 0 });
    if (h) setHeure(h);
  }

  function replanifierLe(jour: Date) {
    action(async () => {
      if (texteModifie) await cal.renommer(el, titre, note);
      if (el.statut !== 'planifie') db.modifier(el.id, { statut: 'planifie' });
      await cal.reporter({ ...el, statut: 'planifie' }, { jour, heure: heureObligatoire ? heure ?? { h: 9, m: 0 } : heure, dureeMin: el.dureeMin });
    });
  }

  function supprimer() {
    Alert.alert('Supprimer ?', `« ${el.titre} » sera supprimé de l'agenda.`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: () => action(() => cal.abandonner(el)) },
    ]);
  }

  function ouvrirListe() {
    const existante = db.listesDeElement(el.id)[0];
    const id = existante?.id ?? db.creerListe(el.titre, el.id);
    fermer(false);
    aller({ nom: 'liste', id, retour: { nom: 'agenda' } });
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => fermer()}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={() => fermer()} />
      <View
        style={{
          backgroundColor: C.fond,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          maxHeight: '88%',
          paddingTop: 8,
        }}
      >
        <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.bordure, marginBottom: 4 }} />
        <ScrollView contentContainerStyle={[S.contenu, { paddingBottom: 32 }]} keyboardShouldPersistTaps="handled">
          {/* Titre et détail modifiables */}
          <View style={[S.carte, { borderLeftWidth: 5, borderLeftColor: info.couleur, gap: 8 }]}>
            <View style={[S.ligne, { justifyContent: 'space-between' }]}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: info.couleur }}>
                {info.emoji} {info.libelle.toUpperCase()}
                {fait ? '  ·  ✓ FAIT' : ''}
              </Text>
              <Pressable onPress={() => fermer()} hitSlop={12}>
                <Text style={{ fontSize: 18, color: C.doux }}>✕</Text>
              </Pressable>
            </View>
            <TextInput
              style={{ fontSize: 19, fontWeight: '700', color: C.texte, padding: 0 }}
              value={titre}
              onChangeText={setTitre}
              multiline
            />
            <TextInput
              style={[S.texte, { color: C.doux, padding: 0 }]}
              value={note}
              onChangeText={setNote}
              placeholder="Ajouter un détail…"
              placeholderTextColor={C.pale}
              multiline
            />
            <Text style={{ fontSize: 13, color: C.doux }}>
              📅 {el.jour ? formatJourHeure(depuisCle(el.jour), lireHeure(el.heure)) : '—'}
              {el.repetition ? `  ·  🔁 ${LIBELLES_REPETITION[el.repetition].toLowerCase()}` : ''}
            </Text>
            {texteModifie && (
              <Bouton titre="Enregistrer les modifications" petit onPress={() => action(() => cal.renommer(el, titre, note))} />
            )}
          </View>

          {/* Replanifier */}
          {!replanifier ? (
            <Bouton titre="↪ Replanifier" onPress={() => setReplanifier(true)} />
          ) : (
            <View style={[S.carte, { gap: 14 }]}>
              <Section titre="Heure">
                <View style={S.enveloppe}>
                  {!heureObligatoire && <Puce texte="Toute la journée" actif={!heure} onPress={() => setHeure(null)} />}
                  <Puce texte={heure ? `⏱ ${texteHeure(heure)}` : '⏱ À une heure…'} actif={!!heure} onPress={changerHeure} />
                </View>
              </Section>
              <Section titre="Nouveau jour">
                <ChoixJour onJour={replanifierLe} />
              </Section>
              {el.repetition && (
                <Text style={S.doux}>🔁 Élément répété : le changement s'applique à toute la série.</Text>
              )}
            </View>
          )}

          {/* Autres actions */}
          <Section titre="Ou bien">
            <View style={[S.ligne, { gap: 6 }]}>
              {!fait && el.type !== 'rdv' && (
                <Bouton titre="✔ Fait" variante="succes" petit onPress={() => action(() => cal.marquerFait(el))} style={{ flex: 1 }} />
              )}
              <Bouton titre="📥 Pile" variante="secondaire" petit onPress={() => action(() => cal.retirerDeLAgenda(el, 'inbox'))} style={{ flex: 1 }} />
              <Bouton titre="💡 Idées" variante="secondaire" petit onPress={() => action(() => cal.retirerDeLAgenda(el, 'unjour'))} style={{ flex: 1 }} />
            </View>
            <View style={[S.ligne, { gap: 6 }]}>
              <Bouton titre={nbListes ? '🛒 Voir la liste' : '🛒 + Liste'} variante="secondaire" petit onPress={ouvrirListe} style={{ flex: 1 }} />
              <Bouton titre="🗑 Supprimer" variante="danger" petit onPress={supprimer} style={{ flex: 1 }} />
            </View>
          </Section>

          {evenement && (
            <Bouton
              titre="📅 Ouvrir dans Google Agenda"
              variante="discret"
              petit
              onPress={() => {
                fermer(false);
                cal.ouvrirEvenement(evenement);
              }}
            />
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
