// Composants d'interface communs (même style dans tous les écrans)
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { choixRapides } from './dates';
import { choisirDate } from './pickers';
import { C, OMBRE, S } from './theme';

type Variante = 'primaire' | 'secondaire' | 'discret' | 'danger' | 'succes';

const FONDS: Record<Variante, string> = {
  primaire: C.primaire,
  secondaire: C.carte,
  discret: 'transparent',
  danger: C.dangerClair,
  succes: C.succes,
};
const TEXTES: Record<Variante, string> = {
  primaire: '#fff',
  secondaire: C.primaire,
  discret: C.doux,
  danger: C.danger,
  succes: '#fff',
};

export function Bouton({
  titre,
  sousTitre,
  onPress,
  variante = 'primaire',
  style,
  desactive,
  petit,
}: {
  titre: string;
  sousTitre?: string;
  onPress: () => void;
  variante?: Variante;
  style?: StyleProp<ViewStyle>;
  desactive?: boolean;
  petit?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desactive}
      style={({ pressed }) => [
        {
          backgroundColor: FONDS[variante],
          minHeight: petit ? 40 : 50,
          paddingVertical: petit ? 8 : 12,
          paddingHorizontal: petit ? 14 : 18,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: variante === 'secondaire' ? 1.5 : 0,
          borderColor: C.primaireClair,
          opacity: desactive ? 0.45 : pressed ? 0.75 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        variante === 'primaire' || variante === 'succes' ? OMBRE : null,
        style,
      ]}
    >
      <Text style={{ color: TEXTES[variante], fontSize: petit ? 14 : 15, fontWeight: '700', textAlign: 'center' }}>{titre}</Text>
      {sousTitre && (
        <Text style={{ color: TEXTES[variante], opacity: 0.8, fontSize: 12, textAlign: 'center', marginTop: 2 }}>{sousTitre}</Text>
      )}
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
        paddingVertical: 9,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1.5,
        borderColor: actif ? couleur : C.bordure,
        backgroundColor: actif ? couleur : C.carte,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ color: actif ? '#fff' : C.texte, fontWeight: actif ? '700' : '500', fontSize: 14 }}>{texte}</Text>
    </Pressable>
  );
}

export function EnTete({
  titre,
  sousTitre,
  retour,
  droite,
}: {
  titre: string;
  sousTitre?: string;
  retour?: () => void;
  droite?: React.ReactNode;
}) {
  return (
    <View style={[S.ligne, { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 12 }]}>
      {retour && (
        <Pressable
          onPress={retour}
          hitSlop={10}
          style={({ pressed }) => [
            { width: 40, height: 40, borderRadius: 20, backgroundColor: C.carte, alignItems: 'center', justifyContent: 'center' },
            OMBRE,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={{ fontSize: 20, color: C.texte, marginTop: -2 }}>←</Text>
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        <Text style={[S.titre, { fontSize: 24 }]} numberOfLines={1}>
          {titre}
        </Text>
        {sousTitre && <Text style={S.doux}>{sousTitre}</Text>}
      </View>
      {droite}
    </View>
  );
}

/** Petit titre de section en majuscules */
export function Section({ titre, droite, children }: { titre: string; droite?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={[S.ligne, { justifyContent: 'space-between' }]}>
        <Text style={S.section}>{titre}</Text>
        {droite}
      </View>
      {children}
    </View>
  );
}

/** Barre de progression (0 → 1) */
export function Progression({ valeur, couleur = C.primaire }: { valeur: number; couleur?: string }) {
  const v = Math.max(0, Math.min(1, valeur));
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: C.bordure, overflow: 'hidden' }}>
      <View style={{ width: `${v * 100}%`, height: '100%', borderRadius: 3, backgroundColor: couleur }} />
    </View>
  );
}

/** Message quand une liste est vide */
export function Vide({ emoji, titre, texte }: { emoji: string; titre: string; texte?: string }) {
  return (
    <View style={[S.carte, { alignItems: 'center', paddingVertical: 28, gap: 6 }]}>
      <Text style={{ fontSize: 44 }}>{emoji}</Text>
      <Text style={[S.sousTitre, { textAlign: 'center' }]}>{titre}</Text>
      {texte && <Text style={[S.doux, { textAlign: 'center' }]}>{texte}</Text>}
    </View>
  );
}

/**
 * Barre d'actions fixée en bas de l'écran : icône au-dessus, texte en dessous, même taille pour tous.
 * Elle réserve elle-même la place de la barre de navigation d'Android (boutons ou gestes).
 */
export function BarreBas({
  actions,
}: {
  actions: { emoji: string; libelle: string; onPress: () => void; danger?: boolean; accent?: boolean; desactive?: boolean }[];
}) {
  const marges = useSafeAreaInsets();
  // Clavier ouvert : la barre se colle au clavier (la barre de navigation est alors cachée dessous)
  const [clavier, setClavier] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setClavier(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setClavier(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 10,
        paddingTop: 8,
        paddingBottom: 10 + (clavier ? 0 : marges.bottom),
        backgroundColor: C.carte,
        borderTopWidth: 1,
        borderTopColor: C.bordure,
        ...OMBRE,
        elevation: 8,
      }}
    >
      {actions.map((a) => (
        <Pressable
          key={a.libelle}
          onPress={a.onPress}
          disabled={a.desactive}
          style={({ pressed }) => ({
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingVertical: 8,
            borderRadius: 12,
            backgroundColor: a.accent ? C.primaire : pressed ? (a.danger ? C.dangerClair : C.primaireClair) : 'transparent',
            transform: [{ scale: pressed ? 0.97 : 1 }],
            opacity: a.desactive ? 0.4 : 1,
          })}
        >
          <Text style={{ fontSize: 22 }}>{a.emoji}</Text>
          <Text style={{ fontSize: 12, fontWeight: '700', marginTop: 2, color: a.accent ? '#fff' : a.danger ? C.danger : C.primaire }}>{a.libelle}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Choix du jour : Aujourd'hui / Demain / Après-demain / Ce week-end / Sem. prochaine / Date… */
export function ChoixJour({ onJour }: { onJour: (d: Date) => void }) {
  const choix = choixRapides();
  return (
    <View style={S.enveloppe}>
      {choix.map((c) => (
        <Bouton key={c.libelle} titre={c.libelle} variante="secondaire" petit onPress={() => onJour(c.jour)} style={{ flexGrow: 1 }} />
      ))}
      <Bouton
        titre="📆 Autre date…"
        variante="secondaire"
        petit
        style={{ flexGrow: 1 }}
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
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <Text style={{ fontSize: 48 }}>📝</Text>
      <ActivityIndicator size="large" color={C.primaire} />
    </View>
  );
}
