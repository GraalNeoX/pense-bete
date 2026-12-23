// Écran principal : la veille et les jours à venir, bande de la semaine, raccourcis pile / idées / listes
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import * as cal from '../calendar';
import * as db from '../db';
import * as sync from '../sync';
import { cleJour, debutJour, plusJours } from '../dates';
import { Aller } from '../navigation';
import { C, OMBRE, S } from '../theme';
import { CleAgenda, Element } from '../types';
import Fiche from './Fiche';

const NB_JOURS = 8; // hier + aujourd'hui + 6 jours
const JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const JOURS_LONGS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const EMOJI: Record<CleAgenda, string> = { tache: '✅', rappel: '⏰', rdv: '📅' };

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

function nomJour(d: Date, auj: Date): string {
  const ecart = Math.round((debutJour(d).getTime() - auj.getTime()) / 86400000);
  if (ecart === 0) return "Aujourd'hui";
  if (ecart === -1) return 'Hier';
  if (ecart === 1) return 'Demain';
  return JOURS_LONGS[d.getDay()][0].toUpperCase() + JOURS_LONGS[d.getDay()].slice(1);
}

export default function Agenda({ aller }: { aller: Aller }) {
  const auj = debutJour();
  const [debut, setDebut] = useState(() => plusJours(auj, -1));
  const [evts, setEvts] = useState<cal.EvenementAffiche[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const defilement = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Record<string, number>>({});
  const yListe = useRef(0);
  const [fiche, setFiche] = useState<{ el: Element; evt: cal.EvenementAffiche } | null>(null);
  const [, setVersion] = useState(0); // force le recalcul des compteurs après une action

  const nbPile = db.compter('inbox');
  const nbIdees = db.compter('unjour');
  const nbListes = db.listes().length;
  const loupes = db.enRetard(cleJour(auj));
  const idsLoupes = new Set(loupes.map((e) => e.id));
  const [etatSync, setEtatSync] = useState(sync.etatSync());

  const jours = Array.from({ length: NB_JOURS }, (_, i) => plusJours(debut, i));
  const fenetreParDefaut = cleJour(debut) === cleJour(plusJours(auj, -1));

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      setEvts(await cal.evenementsEntre(debut, plusJours(debut, NB_JOURS)));
      setErreur(null);
    } catch (e: any) {
      setErreur(e?.message ?? String(e));
    } finally {
      setChargement(false);
    }
  }, [debut]);

  useEffect(() => {
    charger();
    // Des modifications partent encore vers l'agenda : on rafraîchit dès qu'elles sont faites
    // Après chaque synchro (changements venus du PC), on rafraîchit l'affichage
    let precedent = sync.etatSync().statut;
    return sync.suivreSync((e) => {
      setEtatSync(e);
      if (precedent === 'en-cours' && e.statut !== 'en-cours') {
        setVersion((v) => v + 1);
        charger();
      }
      precedent = e.statut;
    });
  }, [charger]);

  // Regroupe par jour
  const parJour = new Map<string, cal.EvenementAffiche[]>();
  for (const e of evts ?? []) {
    const k = cleJour(e.debut);
    if (!parJour.has(k)) parJour.set(k, []);
    parJour.get(k)!.push(e);
  }

  const fin = plusJours(debut, NB_JOURS - 1);
  const titrePeriode =
    debut.getMonth() === fin.getMonth()
      ? `${debut.getDate()} – ${fin.getDate()} ${MOIS_COURTS[fin.getMonth()]}`
      : `${debut.getDate()} ${MOIS_COURTS[debut.getMonth()]} – ${fin.getDate()} ${MOIS_COURTS[fin.getMonth()]}`;

  function allerAuJour(d: Date) {
    const y = positions.current[cleJour(d)];
    if (y !== undefined) defilement.current?.scrollTo({ y: Math.max(0, yListe.current + y - 8), animated: true });
  }

  return (
    <View style={S.ecran}>
      <ScrollView
        ref={defilement}
        contentContainerStyle={{ paddingBottom: 110 }}
        refreshControl={<RefreshControl refreshing={chargement} onRefresh={charger} />}
      >
        {/* En-tête */}
        <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6, flexDirection: 'row', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 28, fontWeight: '800', color: C.texte }}>Pense-bête</Text>
            <Text style={{ fontSize: 15, color: C.doux, marginTop: 2 }}>
              {JOURS_LONGS[auj.getDay()]} {auj.getDate()} {MOIS[auj.getMonth()]}
            </Text>
            {etatSync.statut === 'erreur' && (
              <Text style={{ fontSize: 12, color: C.danger, marginTop: 2 }}>⚠️ Hors ligne — tes changements partiront plus tard</Text>
            )}
            {etatSync.statut === 'non-configure' && (
              <Text style={{ fontSize: 12, color: C.doux, marginTop: 2 }} onPress={() => aller({ nom: 'reglages' })}>
                🔗 Non relié au PC — Réglages
              </Text>
            )}
          </View>
          <Pressable onPress={() => aller({ nom: 'reglages' })} hitSlop={12} style={{ padding: 6 }}>
            <Text style={{ fontSize: 22 }}>⚙️</Text>
          </Pressable>
        </View>

        {/* Pense-bêtes loupés */}
        {loupes.length > 0 && (
          <Pressable
            onPress={() => aller({ nom: 'retard', depuisAccueil: true })}
            style={({ pressed }) => ({
              marginHorizontal: 16,
              marginTop: 10,
              borderRadius: 16,
              padding: 14,
              backgroundColor: '#FDECEA',
              borderWidth: 1,
              borderColor: '#F5C2BD',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              opacity: pressed ? 0.75 : 1,
            })}
          >
            <Text style={{ fontSize: 26 }}>⚠️</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: C.danger }}>
                {loupes.length === 1 ? '1 pense-bête loupé' : `${loupes.length} pense-bêtes loupés`}
              </Text>
              <Text style={{ fontSize: 13, color: C.danger }} numberOfLines={1}>
                {loupes.map((e) => e.titre).join(' · ')}
              </Text>
            </View>
            <Text style={{ fontSize: 14, fontWeight: '700', color: C.danger }}>Gérer ›</Text>
          </Pressable>
        )}

        {/* Raccourcis */}
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 10 }}>
          <Tuile
            emoji="📥"
            libelle="À planifier"
            nombre={nbPile}
            accent={nbPile > 0}
            onPress={() => {
              const ids = db.parStatut('inbox').map((e) => e.id);
              if (ids.length) aller({ nom: 'tri', ids });
            }}
          />
          <Tuile emoji="💡" libelle="Idées" nombre={nbIdees} onPress={() => aller({ nom: 'unjour' })} />
          <Tuile emoji="🛒" libelle="Listes" nombre={nbListes} onPress={() => aller({ nom: 'listes' })} />
        </View>

        {/* Bande de la semaine */}
        <View style={[S.carte, { marginHorizontal: 16, marginTop: 16, paddingHorizontal: 10, paddingVertical: 12, gap: 10 }]}>
          <View style={[S.ligne, { justifyContent: 'space-between' }]}>
            <Pressable onPress={() => setDebut((d) => plusJours(d, -7))} hitSlop={12} style={{ paddingHorizontal: 10 }}>
              <Text style={{ fontSize: 22, color: C.primaire }}>‹</Text>
            </Pressable>
            <Pressable onPress={() => setDebut(plusJours(auj, -1))} disabled={fenetreParDefaut}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: C.texte, textAlign: 'center' }}>{titrePeriode}</Text>
              {!fenetreParDefaut && <Text style={{ fontSize: 12, color: C.primaire, textAlign: 'center' }}>Revenir à aujourd'hui</Text>}
            </Pressable>
            <Pressable onPress={() => setDebut((d) => plusJours(d, 7))} hitSlop={12} style={{ paddingHorizontal: 10 }}>
              <Text style={{ fontSize: 22, color: C.primaire }}>›</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {jours.map((d) => {
              const k = cleJour(d);
              const estAuj = k === cleJour(auj);
              const passe = d < auj;
              const liste = parJour.get(k) ?? [];
              return (
                <Pressable
                  key={k}
                  onPress={() => allerAuJour(d)}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: estAuj ? C.primaire : 'transparent',
                    opacity: passe ? 0.5 : 1,
                  }}
                >
                  <Text style={{ fontSize: 11, color: estAuj ? '#fff' : C.doux }}>{JOURS_COURTS[d.getDay()].slice(0, 3)}</Text>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: estAuj ? '#fff' : C.texte }}>{d.getDate()}</Text>
                  <View style={{ flexDirection: 'row', gap: 2, height: 6, marginTop: 3 }}>
                    {liste.slice(0, 3).map((e) => (
                      <View key={e.id} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: estAuj ? '#fff' : e.couleur }} />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {erreur && <Text style={{ color: C.danger, marginHorizontal: 20, marginTop: 10 }}>{erreur}</Text>}

        {/* Jour par jour */}
        <View style={{ paddingHorizontal: 16, marginTop: 8 }} onLayout={(ev) => (yListe.current = ev.nativeEvent.layout.y)}>
          {jours.map((d) => {
            const k = cleJour(d);
            const estAuj = k === cleJour(auj);
            const passe = d < auj;
            const liste = parJour.get(k) ?? [];
            return (
              <View
                key={k}
                onLayout={(ev) => {
                  positions.current[k] = ev.nativeEvent.layout.y;
                }}
                style={{ marginTop: 16, opacity: passe ? 0.6 : 1 }}
              >
                <View style={[S.ligne, { marginBottom: 8 }]}>
                  {estAuj && <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: C.primaire }} />}
                  <Text style={{ fontSize: 17, fontWeight: '800', color: estAuj ? C.primaire : C.texte }}>{nomJour(d, auj)}</Text>
                  <Text style={{ fontSize: 14, color: C.doux }}>
                    {JOURS_COURTS[d.getDay()]} {d.getDate()} {MOIS_COURTS[d.getMonth()]}
                  </Text>
                  {liste.length > 0 && (
                    <View style={{ marginLeft: 'auto', backgroundColor: C.primaireClair, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 12, color: C.primaire, fontWeight: '700' }}>{liste.length}</Text>
                    </View>
                  )}
                </View>

                {evts && liste.length === 0 && (
                  <Text style={{ fontSize: 14, color: C.doux, fontStyle: 'italic', marginLeft: 4 }}>Rien de prévu</Text>
                )}

                <View style={{ gap: 8 }}>
                  {liste.map((e) => {
                    const fait = e.titre.startsWith('✅');
                    const loupe = !fait && idsLoupes.has(e.elementId);
                    const titre = fait ? e.titre.replace(/^✅\s*/, '') : e.titre;
                    return (
                      <Pressable
                        key={e.id}
                        onPress={() => {
                          // Pense-bête → fiche (modifier, replanifier…) ; autre événement → Google Agenda
                          const el = db.lire(e.elementId);
                          if (el) setFiche({ el, evt: e });
                        }}
                        style={({ pressed }) => ({
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: C.carte,
                          borderRadius: 16,
                          overflow: 'hidden',
                          ...OMBRE,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <View style={{ width: 6, alignSelf: 'stretch', backgroundColor: e.couleur }} />
                        <Text style={{ fontSize: 20, marginLeft: 12 }}>{fait ? '✔️' : e.cle ? EMOJI[e.cle] : '•'}</Text>
                        <View style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 12 }}>
                          <Text
                            style={[
                              { fontSize: 16, color: C.texte, fontWeight: '500' },
                              fait && { textDecorationLine: 'line-through', color: C.doux },
                            ]}
                            numberOfLines={2}
                          >
                            {titre}
                          </Text>
                          <Text style={{ fontSize: 13, color: C.doux, marginTop: 2 }}>
                            {e.journee ? 'Toute la journée' : hhmm(e.debut)}
                            {fait ? ' · fait' : ''}
                          </Text>
                          {loupe && (
                            <Text style={{ fontSize: 12, fontWeight: '700', color: C.danger, marginTop: 2 }}>⚠️ Loupé · à replanifier</Text>
                          )}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>

        <Pressable onPress={() => cal.ouvrirGoogleAgenda()} style={{ alignSelf: 'center', marginTop: 24, padding: 10 }}>
          <Text style={{ color: C.doux, fontSize: 14 }}>📅 Ouvrir Google Agenda</Text>
        </Pressable>
      </ScrollView>

      <Fiche
        element={fiche?.el ?? null}
        evenement={fiche?.evt ?? null}
        aller={aller}
        onFermer={(modifie) => {
          setFiche(null);
          if (modifie) {
            setVersion((v) => v + 1);
            charger();
            // Rechargement une fois l'agenda réellement mis à jour en arrière-plan
            sync.synchroniser();
          }
        }}
      />

      {/* Bouton d'ajout */}
      <Pressable
        onPress={() => aller({ nom: 'capture' })}
        style={({ pressed }) => ({
          position: 'absolute',
          right: 20,
          bottom: 28,
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: C.primaire,
          alignItems: 'center',
          justifyContent: 'center',
          elevation: 6,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: '#fff', fontSize: 34, lineHeight: 38 }}>+</Text>
      </Pressable>
    </View>
  );
}

function Tuile({
  emoji,
  libelle,
  nombre,
  accent,
  onPress,
}: {
  emoji: string;
  libelle: string;
  nombre: number;
  accent?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        borderRadius: 16,
        paddingVertical: 12,
        paddingHorizontal: 10,
        backgroundColor: accent ? C.primaire : C.carte,
        ...OMBRE,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View style={[S.ligne, { justifyContent: 'space-between' }]}>
        <Text style={{ fontSize: 22 }}>{emoji}</Text>
        <Text style={{ fontSize: 20, fontWeight: '800', color: accent ? '#fff' : C.texte }}>{nombre}</Text>
      </View>
      <Text style={{ fontSize: 13, marginTop: 6, fontWeight: '600', color: accent ? '#fff' : C.doux }}>{libelle}</Text>
    </Pressable>
  );
}
