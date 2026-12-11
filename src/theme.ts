import { StyleSheet } from 'react-native';

export const C = {
  fond: '#F6F6F4',
  carte: '#FFFFFF',
  texte: '#1E1E1E',
  doux: '#6B6B6B',
  bordure: '#E2E2DE',
  primaire: '#3949AB',
  primaireClair: '#E8EAF6',
  danger: '#C62828',
  succes: '#2E7D32',
};

export const S = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: C.fond },
  contenu: { padding: 16, gap: 12 },
  titre: { fontSize: 24, fontWeight: '700', color: C.texte },
  sousTitre: { fontSize: 16, fontWeight: '600', color: C.texte },
  texte: { fontSize: 15, color: C.texte },
  doux: { fontSize: 13, color: C.doux },
  carte: {
    backgroundColor: C.carte,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: C.bordure,
    gap: 10,
  },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  enveloppe: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  champ: {
    backgroundColor: C.carte,
    borderWidth: 1,
    borderColor: C.bordure,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: C.texte,
  },
});
