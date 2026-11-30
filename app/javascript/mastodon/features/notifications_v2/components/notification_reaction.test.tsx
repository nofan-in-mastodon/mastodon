import { IntlProvider } from 'react-intl';

import messages from '@/mastodon/locales/zh-CN.json';
import type { NotificationGroupReaction } from '@/mastodon/models/notification_group';
import { render, screen } from '@/testing/rendering';

import { NotificationReaction } from './notification_reaction';

vi.mock('@/mastodon/features/emoji/mode', () => ({
  useEmojiAppState: () => ({ mode: 'native', currentLocale: 'zh-CN' }),
}));

vi.mock('./notification_group_with_status', () => ({
  NotificationGroupWithStatus: ({
    labelRenderer,
    count,
  }: {
    labelRenderer: (name: React.ReactNode, count: number) => React.ReactNode;
    count: number;
  }) => <div>{labelRenderer('Alice', count)}</div>,
}));

const base: NotificationGroupReaction = {
  type: 'reaction',
  statusId: '10',
  sampleAccountIds: ['1'],
  group_key: 'ungrouped-2',
  notifications_count: 1,
  latest_page_notification_at: '2026-12-01T00:00:00Z',
  most_recent_notification_id: '2',
  partial: false,
};

function show(group: NotificationGroupReaction) {
  return render(
    <IntlProvider locale='zh-CN' messages={messages}>
      <NotificationReaction notification={group} unread={false} />
    </IntlProvider>,
  );
}

it('shows the custom emoji inline with the translated notification', () => {
  show({
    ...base,
    reaction: {
      name: 'cat@example.com',
      url: 'https://media.example.com/cat.gif',
      static_url: 'https://media.example.com/cat.png',
    },
  });

  expect(screen.getByText(/Alice 用.*回应了你的嘟文/)).toBeTruthy();
  expect(screen.getByRole('img', { name: ':cat:' }).getAttribute('src')).toBe(
    'https://media.example.com/cat.png',
  );
});

it('keeps the generic label when the server does not provide an emoji', () => {
  show(base);

  expect(screen.getByText('Alice 对你的嘟文添加了表情回应')).toBeTruthy();
});

it('shows just the count for a group, even if the response contains an emoji', () => {
  show({ ...base, notifications_count: 2, reaction: { name: '😂' } });

  expect(screen.getByText('Alice 和其他 1 人回应了你的嘟文')).toBeTruthy();
  expect(screen.queryByText('😂')).toBeNull();
});
