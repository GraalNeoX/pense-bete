// Widget d'écran d'accueil : 4 boutons d'ajout rapide + accès à la pile à planifier
import React from 'react';
import { FlexWidget, requestWidgetUpdate, TextWidget, type WidgetTaskHandlerProps } from 'react-native-android-widget';
import * as db from './db';

export const NOM_WIDGET = 'AjoutRapide';

const BOUTONS = [
  { emoji: '✅', libelle: 'Tâche', lien: 'pensebete://capture?type=tache' },
  { emoji: '⏰', libelle: 'Rappel', lien: 'pensebete://capture?type=rappel' },
  { emoji: '📅', libelle: 'RDV', lien: 'pensebete://capture?type=rdv' },
  { emoji: '💡', libelle: 'Idée', lien: 'pensebete://capture?type=idee' },
] as const;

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
            <TextWidget text={b.emoji} style={{ fontSize: 22 }} />
            <TextWidget text={b.libelle} style={{ fontSize: 13, color: '#3949AB', fontWeight: '600' }} />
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

function rendu() {
  return <WidgetAjout nbPile={db.compter('inbox')} />;
}

/** Appelé par Android (ajout, mise à jour, redimensionnement du widget) */
export async function widgetTaskHandler({ widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === 'WIDGET_ADDED' || widgetAction === 'WIDGET_UPDATE' || widgetAction === 'WIDGET_RESIZED') {
    renderWidget(rendu());
  }
}

/** Rafraîchit le compteur de la pile sur le widget */
export function majWidget() {
  requestWidgetUpdate({ widgetName: NOM_WIDGET, renderWidget: rendu, widgetNotFound: () => {} }).catch(() => {});
}
