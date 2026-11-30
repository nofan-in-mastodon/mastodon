import type { ApiReactionEmojiJSON } from '@/mastodon/api_types/reactions';
import { Emoji } from '@/mastodon/components/emoji';
import { CustomEmojiProvider } from '@/mastodon/components/emoji/context';

export const ReactionImage = ({
  reaction,
}: {
  reaction: ApiReactionEmojiJSON;
}) => {
  const code = reaction.name.split('@')[0] ?? reaction.name;
  return (
    <CustomEmojiProvider
      emojis={
        reaction.url
          ? [
              {
                shortcode: code,
                url: reaction.url,
                static_url: reaction.static_url ?? reaction.url,
              },
            ]
          : []
      }
    >
      <Emoji code={reaction.url ? `:${code}:` : reaction.name} />
    </CustomEmojiProvider>
  );
};
