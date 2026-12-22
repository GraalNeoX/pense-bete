// Widget d'écran d'accueil : 5 boutons d'ajout rapide (tâche, rappel, RDV, idée, liste) + accès à la pile à planifier.
// S'adapte à sa taille : compact en 2 × 1, avec textes quand on l'agrandit.
import React from 'react';
import {
  FlexWidget,
  requestWidgetUpdate,
  TextWidget,
  type WidgetInfo,
  type WidgetTaskHandlerProps,
} from 'react-native-android-widget';
import * as db from './db';

export const NOM_WIDGET = 'AjoutRapide';

const BOUTONS = [
  { emoji: '✅', libelle: 'Tâche', lien: 'pensebete://capture?type=tache' },
  { emoji: '⏰', libelle: 'Rappel', lien: 'pensebete://capture?type=rappel' },
  { emoji: '📅', libelle: 'RDV', lien: 'pensebete://capture?type=rdv' },
  { emoji: '💡', libelle: 'Idée', lien: 'pensebete://capture?type=idee' },
  { emoji: '🛒', libelle: 'Liste', lien: 'pensebete://capture?type=liste' },
] as const;

/** Version compacte (2 × 1) : une seule ligne d'icônes + la pile */
export function WidgetCompact({ nbPile }: { nbPile: number }) {
  const case_ = { flex: 1, height: 'match_parent', borderRadius: 12, alignItems: 'center', justifyContent: 'center' } as const;
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 4,
        flexGap: 3,
      }}
    >
      {BOUTONS.map((b) => (
        <FlexWidget key={b.libelle} clickAction="OPEN_URI" clickActionData={{ uri: b.lien }} style={{ ...case_, backgroundColor: '#E8EAF6' }}>
          <TextWidget text={b.emoji} style={{ fontSize: 16 }} />
        </FlexWidget>
      ))}
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'pensebete://tri' }}
        style={{ ...case_, backgroundColor: nbPile > 0 ? '#3949AB' : '#F1F1EF' }}
      >
        <TextWidget text="📥" style={{ fontSize: 13 }} />
        <TextWidget text={String(nbPile)} style={{ fontSize: 12, fontWeight: '700', color: nbPile > 0 ? '#FFFFFF' : '#6B6B6B' }} />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Version large (agrandie) : icônes avec texte + barre de la pile */
export function WidgetAjout({ nbPile }: { nbPile: number }) {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        backgroundColor: '#FFFFFF',
        borderRadius: 20,
        padding: 8,
        flexGap: 8,
      }}
    >
      <FlexWidget style={{ flex: 1, width: 'match_parent', flexDirection: 'row', flexGap: 8 }}>
        {BOUTONS.map((b) => (
          <FlexWidget
            key={b.libelle}
            clickAction="OPEN_URI"
            clickActionData={{ uri: b.lien }}
            style={{
              flex: 1,
              height: 'match_parent',
              backgroundColor: '#E8EAF6',
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <TextWidget text={b.emoji} style={{ fontSize: 20 }} />
            <TextWidget text={b.libelle} style={{ fontSize: 12, color: '#3949AB', fontWeight: '600' }} />
          </FlexWidget>
        ))}
      </FlexWidget>
      <FlexWidget
        clickAction="OPEN_URI"
        clickActionData={{ uri: 'pensebete://tri' }}
        style={{
          width: 'match_parent',
          backgroundColor: nbPile > 0 ? '#3949AB' : '#F1F1EF',
          borderRadius: 14,
          paddingVertical: 8,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <TextWidget
          text={nbPile === 0 ? '📥 Pile vide' : nbPile === 1 ? '📥 Pile : 1 à planifier' : `📥 Pile : ${nbPile} à planifier`}
          style={{ fontSize: 14, fontWeight: '600', color: nbPile > 0 ? '#FFFFFF' : '#6B6B6B' }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}

/** Choisit la version selon la taille du widget (en dp) */
function rendu(info: WidgetInfo) {
  const nbPile = db.compter('inbox');
  return info.height < 100 ? <WidgetCompact nbPile={nbPile} /> : <WidgetAjout nbPile={nbPile} />;
}

/** Appelé par Android (ajout, mise à jour, redimensionnement du widget) */
export async function widgetTaskHandler({ widgetAction, widgetInfo, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_ADDED' || widgetAction === 'WIDGET_UPDATE' || widgetAction === 'WIDGET_RESIZED') {
    renderWidget(rendu(widgetInfo));
  }
}

/** Rafraîchit le compteur de la pile sur le widget */
export function majWidget() {
  requestWidgetUpdate({ widgetName: NOM_WIDGET, renderWidget: rendu, widgetNotFound: () => {} }).catch(() => {});
}
