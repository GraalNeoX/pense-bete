import { StyleSheet } from 'react-native';

export const C = {
  fond: '#F3F4F9',
  carte: '#FFFFFF',
  texte: '#1C1D24',
  doux: '#6E7080',
  pale: '#A3A5B3',
  bordure: '#E4E5EE',
  primaire: '#3949AB',
  primaireClair: '#E8EAF6',
  jaune: '#FFC92E', // couleur du logo
  jauneClair: '#FFF6D9',
  danger: '#C62828',
  dangerClair: '#FDECEA',
  succes: '#2E7D32',
  succesClair: '#E8F5E9',
};

/** Ombre douce des cartes (Android : elevation) */
export const OMBRE = {
  elevation: 2,
  shadowColor: '#1C1D24',
  shadowOpacity: 0.06,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
} as const;

export const S = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: C.fond },
  contenu: { padding: 16, gap: 14, paddingBottom: 40 },
  titre: { fontSize: 26, fontWeight: '800', color: C.texte },
  sousTitre: { fontSize: 17, fontWeight: '700', color: C.texte },
  texte: { fontSize: 15, color: C.texte },
  doux: { fontSize: 13, color: C.doux },
  section: { fontSize: 12, fontWeight: '800', color: C.doux, letterSpacing: 0.8, textTransform: 'uppercase' },
  carte: {
    backgroundColor: C.carte,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    ...OMBRE,
  },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  enveloppe: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  champ: {
    backgroundColor: C.carte,
    borderWidth: 1.5,
    borderColor: C.bordure,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: C.texte,
  },
});
