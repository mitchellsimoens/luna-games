import type { ThemeId } from '../storage/schemas'

export interface ThemeMeta {
  id: ThemeId
  label: string
  /** Friendly name for each region colour (index-aligned with regionColors). */
  regionNames: string[]
  /** 10 hex colours; mirrors --region-0..9 in src/styles/themes.css. */
  regionColors: string[]
  /** Solid hex mirror of --x-ink, used for contrast checks. */
  xInk: string
  /** Solid colour behind the page (browser chrome, overscroll). */
  pageColor: string
}

export const THEMES: Record<ThemeId, ThemeMeta> = {
  cozy: {
    id: 'cozy',
    label: 'Cozy',
    regionNames: ['Butter', 'Blossom', 'Sky', 'Plum', 'Meadow', 'Honey', 'Lagoon', 'Olive', 'Coral', 'Orchid'],
    regionColors: [
      '#f0d575', '#f7b3cc', '#76c6ef', '#8f6bc0', '#8fcf76',
      '#e9a23b', '#3a967b', '#908840', '#df7884', '#ce77bb',
    ],
    xInk: '#3c2319',
    pageColor: '#f8efe6',
  },
  candy: {
    id: 'candy',
    label: 'Candy',
    regionNames: ['Lemon', 'Bubblegum', 'Soda', 'Grape', 'Lime', 'Tangerine', 'Mint', 'Aqua', 'Pistachio', 'Taffy'],
    regionColors: [
      '#ffd23f', '#ff5fa2', '#3ec1ff', '#9b5cff', '#4be07a',
      '#ff8a3d', '#45a863', '#3fe6ce', '#759d21', '#f294dd',
    ],
    xInk: '#1b1b2f',
    pageColor: '#fff6c9',
  },
  night: {
    id: 'night',
    label: 'Night',
    regionNames: ['Topaz', 'Rose quartz', 'Sapphire', 'Amethyst', 'Jade', 'Amber', 'Lilac', 'Ember', 'Emerald', 'Turquoise'],
    regionColors: [
      '#f5c96b', '#f08bb6', '#5fb8f0', '#a77cf2', '#6fd6a0',
      '#f0995a', '#eeb5f6', '#ef897d', '#56b146', '#08c3bd',
    ],
    xInk: '#140c2d',
    pageColor: '#16132b',
  },
}

export const THEME_IDS = Object.keys(THEMES) as ThemeId[]
