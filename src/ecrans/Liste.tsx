// Une liste de courses : articles à cocher, rattachement à une tâche / idée
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import { depuisCle, formatJour } from '../dates';
import { Aller, Ecran } from '../navigation';
import { C, S } from '../theme';
import { infoType } from '../types';
import { Bouton, EnTete } from '../ui';

export default function Liste({ id, retour, aller }: { id: number; retour?: Ecran; aller: Aller }) {
  const liste = db.lireListe(id);
  const [nom, setNom] = useState(liste?.nom ?? '');
  const [elementId, setElementId] = useState<number | null>(liste?.elementId ?? null);
  const [articles, setArticles] = useState(() => db.articles(id));
  const [nouveau, setNouveau] = useState('');
  const [choixRattachement, setChoixRattachement] = useState(false);
  const champ = useRef<React.ComponentRef<typeof TextInput>>(null);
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

  return (
    <View style={S.ecran}>
      <EnTete titre="🛒 Liste" retour={sortir} />
      <ScrollView contentContainerStyle={S.contenu} keyboardShouldPersistTaps="handled">
        <TextInput
          style={[S.champ, { fontSize: 19, fontWeight: '600' }]}
          value={nom}
          onChangeText={setNom}
          onEndEditing={() => db.modifierListe(id, { nom })}
          placeholder="Nom de la liste"
          placeholderTextColor={C.doux}
        />

        {/* Rattachement */}
        <View style={S.carte}>
          <Text style={S.doux}>Rattachée à</Text>
          <Text style={S.texte}>
            {element ? `${infoType(element.type).emoji} ${element.titre}` : 'Rien (liste indépendante)'}
          </Text>
          <Bouton titre={choixRattachement ? 'Fermer' : 'Changer'} variante="secondaire" onPress={() => setChoixRattachement((v) => !v)} />
          {choixRattachement && (
            <View style={{ gap: 6 }}>
              <Bouton titre="Aucun (liste indépendante)" variante="discret" onPress={() => rattacher(null)} />
              {db.elementsRattachables().map((e) => (
                <Pressable key={e.id} onPress={() => rattacher(e.id)} style={{ paddingVertical: 8 }}>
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

        {/* Ajout d'un article */}
        <View style={S.ligne}>
          <TextInput
            ref={champ}
            style={[S.champ, { flex: 1 }]}
            placeholder="Ajouter un article"
            placeholderTextColor={C.doux}
            value={nouveau}
            onChangeText={setNouveau}
            returnKeyType="done"
            submitBehavior="submit"
            onSubmitEditing={ajouter}
          />
          <Bouton titre="+" onPress={ajouter} />
        </View>

        {/* Articles */}
        {articles.length === 0 && <Text style={S.doux}>La liste est vide.</Text>}
        {articles.map((a) => (
          <View key={a.id} style={[S.carte, S.ligne, { paddingVertical: 10 }]}>
            <Pressable
              style={[S.ligne, { flex: 1 }]}
              onPress={() => {
                db.cocherArticle(a.id, !a.coche);
                recharger();
              }}
            >
              <Text style={{ fontSize: 20 }}>{a.coche ? '☑' : '☐'}</Text>
              <Text style={[S.texte, { flex: 1 }, a.coche ? { textDecorationLine: 'line-through', color: C.doux } : null]}>{a.texte}</Text>
            </Pressable>
            <Pressable
              hitSlop={10}
              onPress={() => {
                db.supprimerArticle(a.id);
                recharger();
              }}
            >
              <Text style={{ color: C.doux, fontSize: 18 }}>✕</Text>
            </Pressable>
          </View>
        ))}

        <Bouton titre="🗑 Supprimer la liste" variante="danger" onPress={supprimerListe} style={{ marginTop: 12 }} />
      </ScrollView>
    </View>
  );
}
