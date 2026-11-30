import { useMemo } from 'react';

import { FormattedMessage } from 'react-intl';

import { ReactionImage } from '@/mastodon/components/reaction_image';
import { StatusLikeActiveIcon } from '@/mastodon/components/status/icons';
import type { NotificationGroupReaction } from 'mastodon/models/notification_group';

import type { LabelRenderer } from './notification_group_with_status';
import { NotificationGroupWithStatus } from './notification_group_with_status';

const createLabelRenderer =
  (reaction: NotificationGroupReaction['reaction']): LabelRenderer =>
  (displayedName, total) => {
    if (reaction) {
      const emoji = <ReactionImage reaction={reaction} />;
      return total === 1 ? (
        <FormattedMessage
          id='notification.reaction_with_emoji'
          defaultMessage='{name} reacted to your post with {emoji}'
          values={{ name: displayedName, emoji }}
        />
      ) : (
        <FormattedMessage
          id='notification.reaction_with_emoji.name_and_others'
          defaultMessage='{name} and {count, plural, one {# other} other {# others}} reacted to your post with {emoji}'
          values={{ name: displayedName, count: total - 1, emoji }}
        />
      );
    }

    if (total === 1)
      return (
        <FormattedMessage
          id='notification.reaction'
          defaultMessage='{name} reacted to your status'
          values={{ name: displayedName }}
        />
      );

    return (
      <FormattedMessage
        id='notification.reaction.name_and_others'
        defaultMessage='{name} and {count, plural, one {# other} other {# others}} reacted to your post'
        values={{
          name: displayedName,
          count: total - 1,
        }}
      />
    );
  };

export const NotificationReaction: React.FC<{
  notification: NotificationGroupReaction;
  unread: boolean;
}> = ({ notification, unread }) => {
  const labelRenderer = useMemo(
    () => createLabelRenderer(notification.reaction),
    [notification.reaction],
  );

  return (
    <NotificationGroupWithStatus
      type='reaction'
      icon={StatusLikeActiveIcon}
      iconId='star'
      accountIds={notification.sampleAccountIds}
      statusId={notification.statusId}
      timestamp={notification.latest_page_notification_at}
      count={notification.notifications_count}
      labelRenderer={labelRenderer}
      unread={unread}
    />
  );
};
