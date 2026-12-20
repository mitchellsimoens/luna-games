const FIXTURE_6_MAP = ['AAACCC', 'AACCEE', 'ADDCEE', 'FDDDEE', 'FFDDBE', 'FFBBBB'];

export const FIXTURE_6 = {
  n: 6,
  regions: FIXTURE_6_MAP.join('')
    .split('')
    .map((ch) => ch.charCodeAt(0) - 'A'.charCodeAt(0)),
  solution: [1, 3, 5, 0, 2, 4],
};
