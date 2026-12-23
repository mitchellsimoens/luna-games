import type { Treat } from './box'

type Labels = Readonly<Record<string, string>>

export const wordFor = (labels: Labels, kind: string, count = 1): string =>
  `${(labels[kind] ?? kind).toLowerCase()}${count === 1 ? '' : 's'}`

export const nameOf = (labels: Labels, treat: Treat): string =>
  `${labels[treat.kind] ?? treat.kind} ${treat.number}`
