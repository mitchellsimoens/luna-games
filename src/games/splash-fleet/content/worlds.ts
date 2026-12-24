import type { PieceId } from '../engine/shapes'

export const WORLD_IDS = ['lagoon', 'candy', 'space'] as const
export type WorldId = (typeof WORLD_IDS)[number]

export interface Friend {
  name: string
  emoji: string
}

export interface World {
  id: WorldId
  label: string
  emoji: string
  /** What a throw that finds nothing sounds like. */
  miss: string
  friends: Readonly<Record<PieceId, Friend>>
  /** Colours of the 3D scene. The page around it is styled by `[data-world]` in splash.css. */
  colors: {
    theirs: readonly [string, string]
    mine: readonly [string, string]
    tray: string
    myTray: string
    known: string
    hit: string
    found: string
    ball: string
    drops: readonly string[]
    drift: readonly string[]
    light: string
    shade: string
  }
}

/** Confetti, in every world. */
export const PARTY = ['#ffd23f', '#ff5fa2', '#3ec1ff', '#9b5cff', '#4be07a'] as const

export const WORLDS: Readonly<Record<WorldId, World>> = {
  lagoon: {
    id: 'lagoon',
    label: 'Mermaid Lagoon',
    emoji: '🧜‍♀️',
    miss: 'Splash!',
    friends: {
      two: { name: 'Clownfish', emoji: '🐠' },
      three: { name: 'Dolphin', emoji: '🐬' },
      bend: { name: 'Mermaid', emoji: '🧜‍♀️' },
      four: { name: 'Whale', emoji: '🐳' },
      block: { name: 'Turtle', emoji: '🐢' },
      five: { name: 'Sea Dragon', emoji: '🐉' },
    },
    colors: {
      theirs: ['#2fb4d6', '#27a3c7'],
      mine: ['#5fd6b8', '#4cc7a8'],
      tray: '#f6d9a0',
      myTray: '#ffe9c4',
      known: '#d3f3f7',
      hit: '#ff8f6b',
      found: '#ffd76a',
      ball: '#ff6fa8',
      drops: ['#ffffff', '#bdf0ff', '#7fdcf5'],
      drift: ['#ffffff', '#c9f6ff'],
      light: '#fff6e0',
      shade: '#3f8fc0',
    },
  },
  candy: {
    id: 'candy',
    label: 'Candy Kingdom',
    emoji: '🍭',
    miss: 'Splat!',
    friends: {
      two: { name: 'Bonbon', emoji: '🍬' },
      three: { name: 'Ice Cream', emoji: '🍦' },
      bend: { name: 'Candy Cane', emoji: '🍭' },
      four: { name: 'Gummy Worm', emoji: '🐛' },
      block: { name: 'Donut', emoji: '🍩' },
      five: { name: 'Candy Train', emoji: '🚂' },
    },
    colors: {
      theirs: ['#ff9ccb', '#fb88bd'],
      mine: ['#b99cf5', '#a988ec'],
      tray: '#8a4b32',
      myTray: '#a8623f',
      known: '#fff0f7',
      hit: '#ffb02e',
      found: '#8fe3a1',
      ball: '#3ec1ff',
      drops: ['#ffffff', '#ffd6ea', '#fff0a8'],
      drift: PARTY,
      light: '#fff4ec',
      shade: '#d879b0',
    },
  },
  space: {
    id: 'space',
    label: 'Starry Space',
    emoji: '🚀',
    miss: 'Poof!',
    friends: {
      two: { name: 'Little Alien', emoji: '👽' },
      three: { name: 'Rocket', emoji: '🚀' },
      bend: { name: 'Space Kitty', emoji: '🐱' },
      four: { name: 'Star Bus', emoji: '🚌' },
      block: { name: 'Planet', emoji: '🪐' },
      five: { name: 'Shooting Star', emoji: '🌠' },
    },
    colors: {
      theirs: ['#5a4bb8', '#4c3ea6'],
      mine: ['#2f7fae', '#276f9c'],
      tray: '#241c52',
      myTray: '#1c3a5c',
      known: '#a9a2e6',
      hit: '#ff7ac2',
      found: '#ffd76a',
      ball: '#ffe27a',
      drops: ['#ffffff', '#d9d2ff', '#9fe8ff'],
      drift: ['#ffffff', '#ffe27a', '#b9a8ff'],
      light: '#f2ecff',
      shade: '#5a4bd0',
    },
  },
}
