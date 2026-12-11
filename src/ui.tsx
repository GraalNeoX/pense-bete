// Petits composants d'interface réutilisés
import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { choixRapides } from './dates';
import { choisirDate } from './pickers';
import { C, S } from './theme';

type Variante = 'primaire' | 'secondaire' | 'discret' | 'danger';

export function Bouton({
  titre,
  onPress,
  variante = 'primaire',
  style,
  desactive,
}: {
  titre: string;
  onPress: () => void;
  variante?: Variante;
  style?: StyleProp<ViewStyle>;
  desactive?: boolean;
}) {
  const fond = { primaire: C.primaire, secondaire: C.primaireClair, discret: 'transparent', danger: '#FDECEA' }[variante];
  const couleur = { primaire: '#fff', secondaire: C.primaire, discret: C.doux, danger: C.danger }[variante];
  return (
    <Pressable
      onPress={onPress}
      disabled={desactive}
      style={({ pressed }) => [
        {
          backgroundColor: fond,
          paddingVertical: 12,
          paddingHorizontal: 16,
          borderRadius: 12,
          alignItems: 'center',
          opacity: desactive ? 0.4 : pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      <Text style={{ color: couleur, fontSize: 15, fontWeight: '600', textAlign: 'center' }}>{titre}</Text>
    </Pressable>
  );
}

export function Puce({
  texte,
  actif,
  couleur = C.primaire,
  onPress,
}: {
  texte: string;
  actif?: boolean;
  couleur?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: actif ? couleur : C.bordure,
        backgroundColor: actif ? couleur + '1A' : C.carte,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: actif ? couleur : C.texte, fontWeight: actif ? '700' : '500' }}>{texte}</Text>
    </Pressable>
  );
}

export function EnTete({ titre, retour, droite }: { titre: string; retour?: () => void; droite?: React.ReactNode }) {
  return (
    <View style={[S.ligne, { paddingHorizontal: 16, paddingVertical: 12, justifyContent: 'space-between' }]}>
      <View style={[S.ligne, { flex: 1 }]}>
        {retour && (
          <Pressable onPress={retour} hitSlop={12} style={{ paddingRight: 8 }}>
            <Text style={{ fontSize: 24, color: C.texte }}>←</Text>
          </Pressable>
        )}
        <Text style={S.titre} numberOfLines={1}>
          {titre}
        </Text>
      </View>
      {droite}
    </View>
  );
}

/** Boutons "Aujourd'hui / Demain / Ce week-end / Sem. prochaine / Date…" */
export function ChoixJour({ onJour }: { onJour: (d: Date) => void }) {
  return (
    <View style={S.enveloppe}>
      {choixRapides().map((c) => (
        <Bouton key={c.libelle} titre={c.libelle} variante="secondaire" onPress={() => onJour(c.jour)} />
      ))}
      <Bouton
        titre="📆 Date…"
        variante="secondaire"
        onPress={async () => {
          const d = await choisirDate();
          if (d) onJour(d);
        }}
      />
    </View>
  );
}

export function Chargement() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" color={C.primaire} />
    </View>
  );
}
