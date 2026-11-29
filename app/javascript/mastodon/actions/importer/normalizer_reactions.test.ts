import { fromJS } from 'immutable';

import type { ApiStatusReactionJSON } from '@/mastodon/api_types/reactions';

import { normalizeStatus } from './normalizer';

const old = fromJS({
  content: 'hello',
  spoiler_text: '',
  contentHtml: 'hello',
  media_attachments: [],
  reactions: [{ name: '😂', count: 1, me: true }],
});
const status = {
  account: { id: '1' },
  content: 'hello',
  spoiler_text: '',
  media_attachments: [],
  reactions: [{ name: '😂', count: 2 }],
};
it('retains my flag when a public stream refreshes the aggregate count', () => {
  expect(
    (normalizeStatus(status, old, {}) as { reactions: ApiStatusReactionJSON[] })
      .reactions,
  ).toEqual([{ name: '😂', count: 2, me: true }]);
});
it('honors an explicit false from an authenticated response', () => {
  expect(
    (
      normalizeStatus(
        { ...status, reactions: [{ name: '😂', count: 2, me: false }] },
        old,
        {},
      ) as { reactions: ApiStatusReactionJSON[] }
    ).reactions,
  ).toEqual([{ name: '😂', count: 2, me: false }]);
});
