/* eslint-disable jsx-a11y/no-noninteractive-element-interactions -- Stop delegated status navigation for the picker and reaction controls. */
/* eslint-disable react/jsx-no-bind -- Each reaction button captures its own emoji identity. */
import { lazy, Suspense, useRef, useState } from 'react';

import { FormattedMessage, useIntl } from 'react-intl';

import type { EmojiData } from 'emoji-mart';

import { useEmoji as emojiUse } from '@/mastodon/actions/emojis';
import { importFetchedStatus } from '@/mastodon/actions/importer';
import { apiRequestPost } from '@/mastodon/api';
import type { ApiStatusJSON } from '@/mastodon/api_types/statuses';
import { Emoji } from '@/mastodon/components/emoji';
import { CustomEmojiProvider } from '@/mastodon/components/emoji/context';
import { Popover } from '@/mastodon/components/popover';
import { useStatus } from '@/mastodon/hooks/useStatus';
import { initialState, me } from '@/mastodon/initial_state';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';
import MoodIcon from '@/material-icons/400-24px/mood.svg?react';

import { selectFrequentlyUsedEmoji } from './reaction_picker_preferences';

import './status_reactions.scss';

const Picker = lazy(() =>
  import('@/mastodon/features/emoji/emoji_picker').then(({ Picker }) => ({
    default: Picker,
  })),
);

export const StatusReactions: React.FC<{ statusId: string }> = ({
  statusId,
}) => <Reactions key={statusId} statusId={statusId} />;

const Reactions: React.FC<{ statusId: string }> = ({ statusId }) => {
  const status = useStatus(statusId);
  const dispatch = useAppDispatch();
  const frequentlyUsedEmojis = useAppSelector(selectFrequentlyUsedEmoji);
  const intl = useIntl();
  const [target, setTarget] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const reactions = [...(status?.reactions ?? [])].sort(
    (a, b) => b.count - a.count,
  );
  const limit = initialState?.meta.max_reactions ?? 1;
  const visible = initialState?.meta.visible_reactions ?? 6;
  const enabled = !!initialState?.meta.reactions_enabled;
  const ownCount = reactions.filter((r) => r.me).length;

  if (!enabled || !status || visible === 0) return null;

  const change = async (name: string, remove = false) => {
    if (!me || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const data = await apiRequestPost<ApiStatusJSON>(
        `v1/statuses/${statusId}/${remove ? 'unreact' : 'react'}/${encodeURIComponent(name)}`,
      );
      if (data.id) dispatch(importFetchedStatus(data));
    } catch {
      setError(
        intl.formatMessage({
          id: 'status.reaction_error',
          defaultMessage: 'Could not update your reaction. Please try again.',
        }),
      );
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const pick = (emoji: EmojiData) => {
    const name =
      'native' in emoji && emoji.native
        ? emoji.native.replace(/^:|:$/g, '')
        : emoji.id;
    setOpen(false);
    if (name) {
      dispatch(emojiUse({ ...emoji, native: name }));
      void change(name);
    }
  };

  return (
    <div
      role='group'
      className='nofan-reactions'
      onClick={(e) => {
        e.stopPropagation();
      }}
      onAuxClick={(e) => {
        e.stopPropagation();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
      }}
    >
      <div
        className='nofan-reactions__items'
        aria-label={intl.formatMessage({
          id: 'status.reactions',
          defaultMessage: 'Emoji reactions',
        })}
      >
        {reactions.slice(0, visible).map((reaction) => (
          <button
            type='button'
            key={reaction.name}
            className='nofan-reactions__item'
            aria-pressed={!!reaction.me}
            aria-label={`${reaction.name}: ${reaction.count}`}
            disabled={!me || pending || (!reaction.me && ownCount >= limit)}
            onClick={() => {
              void change(reaction.name, !!reaction.me);
            }}
          >
            <CustomEmojiProvider
              emojis={
                reaction.url
                  ? [
                      {
                        shortcode: reaction.name.split('@')[0] ?? reaction.name,
                        url: reaction.url,
                        static_url: reaction.static_url ?? reaction.url,
                      },
                    ]
                  : []
              }
            >
              <Emoji
                code={
                  reaction.url
                    ? `:${reaction.name.split('@')[0]}:`
                    : reaction.name
                }
              />
            </CustomEmojiProvider>
            <span>{reaction.count}</span>
          </button>
        ))}
        {me && (
          <button
            type='button'
            className='nofan-reactions__add'
            ref={setTarget}
            disabled={pending || ownCount >= limit}
            aria-expanded={open}
            aria-label={intl.formatMessage({
              id: 'status.react',
              defaultMessage: 'Add emoji reaction',
            })}
            onClick={() => {
              setOpen(!open);
            }}
          >
            <MoodIcon width={18} height={18} aria-hidden='true' />
          </button>
        )}
      </div>
      {reactions.length > visible && (
        <details>
          <summary>
            <FormattedMessage
              id='status.more_reactions'
              defaultMessage='Show all reactions'
            />
          </summary>
          <div className='nofan-reactions__items'>
            {reactions.slice(visible).map((reaction) => (
              <button
                type='button'
                key={reaction.name}
                aria-pressed={!!reaction.me}
                disabled={!me || pending || (!reaction.me && ownCount >= limit)}
                onClick={() => {
                  void change(reaction.name, !!reaction.me);
                }}
              >
                {reaction.name} {reaction.count}
              </button>
            ))}
          </div>
        </details>
      )}
      {error && <span role='alert'>{error}</span>}
      <Popover
        isOpen={open}
        onClose={() => {
          setOpen(false);
        }}
        reference={target}
        placement='top-start'
        offset={4}
      >
        {({ props }) => (
          <div
            {...props}
            className='nofan-reactions__picker'
            role='dialog'
            aria-label={intl.formatMessage({
              id: 'status.react',
              defaultMessage: 'Add emoji reaction',
            })}
          >
            <Suspense fallback={<span role='status'>…</span>}>
              <Picker
                i18n={{
                  search: intl.formatMessage({
                    id: 'emoji_button.search',
                    defaultMessage: 'Search...',
                  }),
                  categories: {
                    recent: intl.formatMessage({
                      id: 'emoji_button.recent',
                      defaultMessage: 'Frequently used',
                    }),
                    custom: intl.formatMessage({
                      id: 'emoji_button.custom',
                      defaultMessage: 'Custom',
                    }),
                  },
                }}
                onClick={pick}
                recent={frequentlyUsedEmojis}
                showPreview={false}
                showSkinTones={false}
                emojiSize={24}
                perLine={8}
              />
            </Suspense>
          </div>
        )}
      </Popover>
    </div>
  );
};
