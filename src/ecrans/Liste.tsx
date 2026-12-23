// Une liste de courses : articles à cocher, rattachement à une tâche / idée
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { depuisCle, formatJour } from '../dates';
import { Aller, Ecran } from '../navigation';
import { C, S } from '../theme';
import { infoType } from '../types';
import { BarreBas, Bouton, EnTete, Progression, Section } from '../ui';

const TURQUOISE = '#00838F';

export default function Liste({ id, retour, aller }: { id: number; retour?: Ecran; aller: Aller }) {
  const liste = db.lireListe(id);
  const [nom, setNom] = useState(liste?.nom ?? '');
  const [elementId, setElementId] = useState<number | null>(liste?.elementId ?? null);
  const [articles, setArticles] = useState(() => db.articles(id));
  const [nouveau, setNouveau] = useState('');
  const [choixRattachement, setChoixRattachement] = useState(false);
  const champ = useRef<React.ComponentRef<typeof TextInput>>(null);
  const defilement = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Éléments dont la description Google doit être mise à jour en quittant l'écran
  const aMettreAJour = useRef(new Set<number>());

  useEffect(() => {
    if (liste?.elementId) aMettreAJour.current.add(liste.elementId);
    return () => {
      for (const e of aMettreAJour.current) cal.majNotesEvenement(e).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recharger = () => setArticles(db.articles(id));
  const sortir = () => aller(retour ?? { nom: 'listes' });

  if (!liste) {
    return (
      <View style={S.ecran}>
        <EnTete titre="Liste introuvable" retour={sortir} />
      </View>
    );
  }

  function ajouter() {
    const t = nouveau.trim();
    if (!t) return;
    db.ajouterArticle(id, t);
    setNouveau('');
    recharger();
    champ.current?.focus();
  }

  function rattacher(eid: number | null) {
    db.modifierListe(id, { elementId: eid });
    if (eid) aMettreAJour.current.add(eid);
    setElementId(eid);
    setChoixRattachement(false);
  }

  function supprimerListe() {
    Alert.alert('Supprimer la liste ?', `« ${nom} » et ses ${articles.length} article(s)`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          db.supprimerListe(id);
          sortir();
        },
      },
    ]);
  }

  const element = elementId ? db.lire(elementId) : null;
  const coches = articles.filter((a) => a.coche).length;

  return (
    <View style={S.ecran}>
      <EnTete
        titre="Liste"
        sousTitre={articles.length ? `${coches}/${articles.length} cochés` : undefined}
        retour={sortir}
      />
      <ScrollView ref={defilement} contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        {/* Nom + progression */}
        <View style={[S.carte, { borderLeftWidth: 5, borderLeftColor: TURQUOISE, gap: 10 }]}>
          <TextInput
            style={{ fontSize: 20, fontWeight: '800', color: C.texte, padding: 0 }}
            value={nom}
            onChangeText={setNom}
            onEndEditing={() => db.modifierListe(id, { nom })}
            placeholder="Nom de la liste"
            placeholderTextColor={C.pale}
          />
          <Progression valeur={articles.length ? coches / articles.length : 0} couleur={TURQUOISE} />
        </View>

        {/* Ajout d'un article */}
        <View style={[S.carte, { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingLeft: 14, paddingRight: 8 }]}>
          <TextInput
            ref={champ}
            style={{ flex: 1, fontSize: 16, color: C.texte, paddingVertical: 8 }}
            placeholder="Ajouter un article"
            placeholderTextColor={C.pale}
            value={nouveau}
            onChangeText={setNouveau}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={ajouter}
          />
          <Bouton titre="+" petit onPress={ajouter} style={{ minWidth: 48 }} />
        </View>

        {/* Articles */}
        <Section titre="Articles">
          {articles.length === 0 && <Text style={[S.doux, { fontStyle: 'italic' }]}>La liste est vide.</Text>}
          <View style={[S.carte, { padding: 4, gap: 0, display: articles.length ? 'flex' : 'none' }]}>
            {articles.map((a, i) => (
              <View
                key={a.id}
                style={[S.ligne, { paddingVertical: 12, paddingHorizontal: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.bordure }]}
              >
                <Pressable
                  style={[S.ligne, { flex: 1, gap: 12 }]}
                  onPress={() => {
                    db.cocherArticle(a.id, !a.coche);
                    recharger();
                  }}
                >
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: a.coche ? C.succes : C.pale,
                      backgroundColor: a.coche ? C.succes : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {!!a.coche && <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>✓</Text>}
                  </View>
                  <Text style={[S.texte, { flex: 1, fontSize: 16 }, a.coche ? { textDecorationLine: 'line-through', color: C.pale } : null]}>
                    {a.texte}
                  </Text>
                </Pressable>
                <Pressable
                  hitSlop={10}
                  onPress={() => {
                    db.supprimerArticle(a.id);
                    recharger();
                  }}
                >
                  <Text style={{ color: C.pale, fontSize: 18 }}>✕</Text>
                </Pressable>
              </View>
            ))}
          </View>
        </Section>

        {/* Rattachement */}
        <Section titre="Rattachée à">
          <View style={[S.carte, { gap: 10 }]}>
            <View style={S.ligne}>
              <Text style={{ fontSize: 18 }}>{element ? (element.statut === 'unjour' ? '💡' : infoType(element.type).emoji) : '🔗'}</Text>
              <Text style={[S.texte, { flex: 1, fontWeight: element ? '600' : '400', color: element ? C.texte : C.doux }]}>
                {element ? element.titre : 'Rien — liste indépendante'}
              </Text>
              <Bouton titre={choixRattachement ? 'Fermer' : 'Changer'} variante="secondaire" petit onPress={() => setChoixRattachement((v) => !v)} />
            </View>
            {choixRattachement && (
              <View style={{ borderTopWidth: 1, borderTopColor: C.bordure, paddingTop: 6 }}>
                <Pressable onPress={() => rattacher(null)} style={{ paddingVertical: 10 }}>
                  <Text style={[S.texte, { color: C.doux }]}>🔗 Aucun (liste indépendante)</Text>
                </Pressable>
                {db.elementsRattachables().map((e) => (
                  <Pressable key={e.id} onPress={() => rattacher(e.id)} style={{ paddingVertical: 10 }}>
                    <Text style={S.texte} numberOfLines={1}>
                      {e.statut === 'unjour' ? '💡' : infoType(e.type).emoji} {e.titre}
                      <Text style={S.doux}>
                        {e.statut === 'planifie' && e.jour ? `  · ${formatJour(depuisCle(e.jour))}` : e.statut === 'inbox' ? '  · pile' : ''}
                      </Text>
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </Section>

      </ScrollView>
      <BarreBas
        actions={[
          { emoji: '➕', libelle: 'Article', onPress: () => champ.current?.focus() },
          {
            emoji: '🔗',
            libelle: element ? 'Rattachée ✓' : 'Rattacher',
            onPress: () => {
              setChoixRattachement((v) => !v);
              setTimeout(() => defilement.current?.scrollToEnd({ animated: true }), 50);
            },
          },
          { emoji: '🗑️', libelle: 'Supprimer', onPress: supprimerListe, danger: true },
        ]}
      />
    </View>
  );
}
