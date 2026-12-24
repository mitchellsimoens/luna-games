/**
 * Drivers who have left their car. Kept in counters, because the shape of a save is frozen:
 * `onFoot.<visitId>` marks one now walking, and `car.<facilityId>.<place>` holds the look, plus one,
 * of the car standing there.
 */
export const ON_FOOT = 'onFoot.'
export const CAR = 'car.'

export const footKey = (visitId: string): string => `${ON_FOOT}${visitId}`
export const carKey = (facilityId: string, index: number): string => `${CAR}${facilityId}.${index}`

/** The place a car key names. Ids may have dots of their own. */
export function carPlace(key: string): { facilityId: string; index: number } {
  const dot = key.lastIndexOf('.')
  return { facilityId: key.slice(CAR.length, dot), index: Number(key.slice(dot + 1)) }
}
