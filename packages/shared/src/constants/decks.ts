// ==============================================================================
// CATÁLOGO DE MAZOS TEMÁTICOS (TEMÁTICA INICIAL: 27 FRUTAS)
// Contiene exactamente 27 ítems únicos para cubrir tanto tableros de 52 (26 pares)
// como de 54 casillas (27 pares) con vectores SVG de alta nitidez.
// ==============================================================================

import type { DeckDefinition } from '../types/game';

/** Identificador del mazo por defecto al crear una sala nueva */
export const DEFAULT_DECK_ID = 'fruits_classic';

/** Mazo inicial de frutas con colores de acento para efectos de partículas */
export const FRUITS_CLASSIC_DECK: DeckDefinition = {
  id: 'fruits_classic',
  nameI18nKey: 'decks.fruits_classic.name',
  descriptionI18nKey: 'decks.fruits_classic.description',
  items: [
    { itemCode: 'apple', i18nKey: 'decks.fruits.apple', svgAssetPath: '/assets/decks/fruits/apple.svg', accentColor: '#EF4444' },
    { itemCode: 'banana', i18nKey: 'decks.fruits.banana', svgAssetPath: '/assets/decks/fruits/banana.svg', accentColor: '#FACC15' },
    { itemCode: 'strawberry', i18nKey: 'decks.fruits.strawberry', svgAssetPath: '/assets/decks/fruits/strawberry.svg', accentColor: '#F43F5E' },
    { itemCode: 'orange', i18nKey: 'decks.fruits.orange', svgAssetPath: '/assets/decks/fruits/orange.svg', accentColor: '#F97316' },
    { itemCode: 'watermelon', i18nKey: 'decks.fruits.watermelon', svgAssetPath: '/assets/decks/fruits/watermelon.svg', accentColor: '#10B981' },
    { itemCode: 'grape', i18nKey: 'decks.fruits.grape', svgAssetPath: '/assets/decks/fruits/grape.svg', accentColor: '#8B5CF6' },
    { itemCode: 'pineapple', i18nKey: 'decks.fruits.pineapple', svgAssetPath: '/assets/decks/fruits/pineapple.svg', accentColor: '#EAB308' },
    { itemCode: 'cherry', i18nKey: 'decks.fruits.cherry', svgAssetPath: '/assets/decks/fruits/cherry.svg', accentColor: '#DC2626' },
    { itemCode: 'peach', i18nKey: 'decks.fruits.peach', svgAssetPath: '/assets/decks/fruits/peach.svg', accentColor: '#FB923C' },
    { itemCode: 'pear', i18nKey: 'decks.fruits.pear', svgAssetPath: '/assets/decks/fruits/pear.svg', accentColor: '#84CC16' },
    { itemCode: 'lemon', i18nKey: 'decks.fruits.lemon', svgAssetPath: '/assets/decks/fruits/lemon.svg', accentColor: '#FDE047' },
    { itemCode: 'lime', i18nKey: 'decks.fruits.lime', svgAssetPath: '/assets/decks/fruits/lime.svg', accentColor: '#22C55E' },
    { itemCode: 'kiwi', i18nKey: 'decks.fruits.kiwi', svgAssetPath: '/assets/decks/fruits/kiwi.svg', accentColor: '#65A30D' },
    { itemCode: 'mango', i18nKey: 'decks.fruits.mango', svgAssetPath: '/assets/decks/fruits/mango.svg', accentColor: '#F59E0B' },
    { itemCode: 'blueberry', i18nKey: 'decks.fruits.blueberry', svgAssetPath: '/assets/decks/fruits/blueberry.svg', accentColor: '#3B82F6' },
    { itemCode: 'coconut', i18nKey: 'decks.fruits.coconut', svgAssetPath: '/assets/decks/fruits/coconut.svg', accentColor: '#D6D3D1' },
    { itemCode: 'avocado', i18nKey: 'decks.fruits.avocado', svgAssetPath: '/assets/decks/fruits/avocado.svg', accentColor: '#15803D' },
    { itemCode: 'plum', i18nKey: 'decks.fruits.plum', svgAssetPath: '/assets/decks/fruits/plum.svg', accentColor: '#9333EA' },
    { itemCode: 'melon', i18nKey: 'decks.fruits.melon', svgAssetPath: '/assets/decks/fruits/melon.svg', accentColor: '#A3E635' },
    { itemCode: 'pomegranate', i18nKey: 'decks.fruits.pomegranate', svgAssetPath: '/assets/decks/fruits/pomegranate.svg', accentColor: '#BE123C' },
    { itemCode: 'raspberry', i18nKey: 'decks.fruits.raspberry', svgAssetPath: '/assets/decks/fruits/raspberry.svg', accentColor: '#E11D48' },
    { itemCode: 'blackberry', i18nKey: 'decks.fruits.blackberry', svgAssetPath: '/assets/decks/fruits/blackberry.svg', accentColor: '#4C1D95' },
    { itemCode: 'dragonfruit', i18nKey: 'decks.fruits.dragonfruit', svgAssetPath: '/assets/decks/fruits/dragonfruit.svg', accentColor: '#EC4899' },
    { itemCode: 'fig', i18nKey: 'decks.fruits.fig', svgAssetPath: '/assets/decks/fruits/fig.svg', accentColor: '#7E22CE' },
    { itemCode: 'papaya', i18nKey: 'decks.fruits.papaya', svgAssetPath: '/assets/decks/fruits/papaya.svg', accentColor: '#EA580C' },
    { itemCode: 'apricot', i18nKey: 'decks.fruits.apricot', svgAssetPath: '/assets/decks/fruits/apricot.svg', accentColor: '#FDBA74' },
    { itemCode: 'lychee', i18nKey: 'decks.fruits.lychee', svgAssetPath: '/assets/decks/fruits/lychee.svg', accentColor: '#FDA4AF' }
  ]
};

/** Registro global de mazos disponibles indexados por su identificador */
export const DECK_CATALOG: Readonly<Record<string, DeckDefinition>> = {
  [FRUITS_CLASSIC_DECK.id]: FRUITS_CLASSIC_DECK
};

/** Obtiene un mazo por ID, devolviendo el mazo clásico de frutas como respaldo seguro */
export function getDeckById(deckId: string): DeckDefinition {
  return DECK_CATALOG[deckId] ?? FRUITS_CLASSIC_DECK;
}
