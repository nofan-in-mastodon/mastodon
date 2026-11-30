import {
  reactionTray,
  stableReactionRows,
  visibleReactionRows,
} from '../reaction_rows';

it('keeps existing chips in place when counts change', () => {
  expect(
    stableReactionRows(
      [
        { name: '😂', count: 1 },
        { name: '❤️', count: 20 },
      ],
      ['😂', '❤️'],
    ).map((r) => r.name),
  ).toEqual(['😂', '❤️']);
});
it('sorts new arrivals by count without moving existing chips', () => {
  expect(
    stableReactionRows(
      [
        { name: '😂', count: 1 },
        { name: '❤️', count: 20 },
        { name: '👍', count: 10 },
      ],
      ['😂'],
    ).map((r) => r.name),
  ).toEqual(['😂', '❤️', '👍']);
});
it('keeps own responses visible outside the timeline limit', () => {
  const rows = [
    { name: '😂', count: 10 },
    { name: '❤️', count: 1, me: true },
  ];
  expect(visibleReactionRows(rows, 1)).toEqual(rows);
});

it('remembers custom images and fills a bounded quick tray without duplicates', () => {
  const rows = reactionTray(
    JSON.stringify([
      { name: 'localcat', url: 'https://media.example/cat.png' },
      { name: '❤️' },
    ]),
  );
  expect(rows).toHaveLength(8);
  expect(rows[0]?.url).toBe('https://media.example/cat.png');
  expect(rows.filter((r) => r.name === '❤️')).toHaveLength(1);
});
it('recovers from malformed tray preferences', () => {
  expect(reactionTray('{')).toHaveLength(8);
});

it('uses arrival, current count or local availability as requested', () => {
  const rows = [
    { name: 'cat@remote.example', count: 10 },
    { name: '😂', count: 1 },
    { name: '❤️', count: 5 },
  ];
  const names = (mode: 'arrival' | 'count' | 'available') =>
    stableReactionRows(rows, [], mode).map((row) => row.name);
  expect(names('arrival')).toEqual(['cat@remote.example', '😂', '❤️']);
  expect(names('count')).toEqual(['cat@remote.example', '❤️', '😂']);
  expect(names('available')).toEqual(['❤️', '😂', 'cat@remote.example']);
});
