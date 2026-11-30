/* eslint-disable jsx-a11y/no-noninteractive-element-interactions -- Stop delegated status navigation for the picker and reaction controls. */
/* eslint-disable react/jsx-no-bind -- Each reaction button captures its own emoji identity. */
import { cloneElement, lazy, Suspense, useRef, useState } from 'react';

import { FormattedMessage, useIntl } from 'react-intl';

import type { EmojiData } from 'emoji-mart';

import { useEmoji as emojiUse } from '@/mastodon/actions/emojis';
import { importFetchedStatus } from '@/mastodon/actions/importer';
import { changeSetting } from '@/mastodon/actions/settings';
import { apiRequestPost, apiRequestPut } from '@/mastodon/api';
import type { ApiStatusJSON } from '@/mastodon/api_types/statuses';
import { Popover } from '@/mastodon/components/popover';
import { useStatus } from '@/mastodon/hooks/useStatus';
import { initialState, me } from '@/mastodon/initial_state';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';
import AddIcon from '@/material-icons/400-24px/add.svg?react';

import { ReactionChip, ReactionImage } from './reaction_chip';
import { selectFrequentlyUsedEmoji } from './reaction_picker_preferences';
import {
  mergeReactionRows,
  reactionTray,
  stableReactionRows,
  visibleReactionRows,
} from './reaction_rows';

import './status_reactions.scss';

const DEFAULT_VISIBLE_REACTIONS = 6;

const Picker = lazy(() =>
  import('@/mastodon/features/emoji/emoji_picker').then(({ Picker }) => ({
    default: Picker,
  })),
);

export const StatusReactions: React.FC<{
  statusId: string;
  detailed?: boolean;
}> = ({ statusId, detailed = false }) => (
  <Reactions key={statusId} statusId={statusId} detailed={detailed} />
);

type FavouriteControl = React.ReactElement<{
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  title?: string;
  tooltip?: { type: 'label'; text: string };
  'aria-label'?: string;
  'aria-haspopup'?: 'dialog';
  'aria-expanded'?: boolean;
}>;

export const ReactionFavouriteButton: React.FC<{
  statusId: string;
  children: FavouriteControl;
}> = ({ statusId, children }) => {
  if (
    !me ||
    !initialState?.meta.reactions_enabled ||
    initialState.meta.reaction_bar_visibility === 'never' ||
    initialState.meta.reaction_favourite_button !== 'tray'
  )
    return children;

  return (
    <Reactions key={statusId} statusId={statusId} favouriteControl={children} />
  );
};

const Reactions: React.FC<{
  statusId: string;
  detailed?: boolean;
  favouriteControl?: FavouriteControl;
}> = ({ statusId, detailed = false, favouriteControl }) => {
  const status = useStatus(statusId);
  const dispatch = useAppDispatch();
  const frequentlyUsedEmojis = useAppSelector(selectFrequentlyUsedEmoji);
  const trayRaw = useAppSelector(
    (state) => state.settings.get('nofanReactionTray') as string | undefined,
  );
  const tray = reactionTray(trayRaw);
  const intl = useIntl();
  const [target, setTarget] = useState<HTMLButtonElement | null>(null);
  const [favouriteTarget, setFavouriteTarget] =
    useState<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const mode = initialState?.meta.reaction_bar_order ?? 'auto';
  const visibility = initialState?.meta.reaction_bar_visibility ?? 'always';
  const merge = initialState?.meta.reaction_bar_merge ?? 'auto';
  const rawReactions = status?.reactions ?? [];
  const rows =
    merge === 'always' || (merge === 'auto' && !detailed)
      ? mergeReactionRows(rawReactions)
      : rawReactions;
  const reactions = stableReactionRows(rows, order, mode);
  const names = reactions.map((row) => row.name);
  if (
    names.length !== order.length ||
    names.some((name, i) => name !== order[i])
  )
    setOrder(names);
  const limit = initialState?.meta.max_reactions ?? 1;
  const enabled = !!initialState?.meta.reactions_enabled;
  const ownCount = rawReactions.filter((r) => r.me).length;
  const shown =
    detailed || expanded
      ? reactions
      : visibleReactionRows(reactions, DEFAULT_VISIBLE_REACTIONS);

  if (
    !enabled ||
    !status ||
    visibility === 'never' ||
    (!favouriteControl &&
      !detailed &&
      visibility === 'auto' &&
      reactions.length === 0)
  )
    return favouriteControl ?? null;

  const change = async (name: string, remove = false) => {
    if (!me || inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const request =
        remove || limit !== 1
          ? apiRequestPost<ApiStatusJSON>
          : apiRequestPut<ApiStatusJSON>;
      const data = await request(
        `v1/statuses/${statusId}/${remove ? 'unreact' : 'react'}/${encodeURIComponent(name)}`,
      );
      if (data.id) dispatch(importFetchedStatus(data));
      if (!remove) {
        const selected = data.reactions?.find((row) => row.name === name);
        if (selected)
          dispatch(
            changeSetting(
              ['nofanReactionTray'],
              JSON.stringify(
                [selected, ...tray.filter((row) => row.name !== name)].slice(
                  0,
                  8,
                ),
              ),
            ),
          );
      }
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

  const pickerContent = (
    <>
      <div
        className='nofan-reactions__tray'
        role='group'
        aria-label={intl.formatMessage({
          id: 'status.quick_reactions',
          defaultMessage: 'Quick reactions',
        })}
      >
        {tray.map((row) => (
          <button
            key={row.name}
            type='button'
            title={row.name}
            aria-label={row.name}
            aria-pressed={reactions.some(
              (reaction) => reaction.name === row.name && reaction.me,
            )}
            disabled={pending}
            onClick={() => {
              setOpen(false);
              void change(row.name, false);
            }}
          >
            <ReactionImage reaction={row} />
          </button>
        ))}
      </div>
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
    </>
  );
  const pickerTitle = intl.formatMessage({
    id: 'status.react',
    defaultMessage: 'Add emoji reaction',
  });
  const picker = (
    <Popover
      isOpen={open}
      onClose={() => {
        setOpen(false);
      }}
      reference={favouriteControl ? favouriteTarget : target}
      placement='top-start'
      offset={4}
    >
      {({ props }) => (
        <div
          {...props}
          className='nofan-reactions__picker'
          data-wxw-emoji-preview='off'
          role='dialog'
          aria-label={pickerTitle}
          onClick={(event) => {
            event.stopPropagation();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ')
              event.stopPropagation();
          }}
        >
          {favouriteControl && (
            <div className='nofan-reactions__tray'>
              <button
                type='button'
                onClick={(event) => {
                  event.stopPropagation();
                  setOpen(false);
                  favouriteControl.props.onClick?.(event);
                }}
              >
                {status.favourited ? (
                  <FormattedMessage
                    id='status.remove_favourite'
                    defaultMessage='Remove from favorites'
                  />
                ) : (
                  <FormattedMessage
                    id='status.favourite'
                    defaultMessage='Favorite'
                  />
                )}
              </button>
            </div>
          )}
          {pickerContent}
        </div>
      )}
    </Popover>
  );

  if (favouriteControl) {
    return (
      <>
        <span
          className='nofan-reactions__favourite-trigger'
          ref={setFavouriteTarget}
        >
          {cloneElement(favouriteControl, {
            onClick: (event) => {
              event.stopPropagation();
              setOpen(!open);
            },
            title: pickerTitle,
            ...(favouriteControl.props.tooltip
              ? { tooltip: { type: 'label', text: pickerTitle } }
              : {}),
            'aria-label': pickerTitle,
            'aria-haspopup': 'dialog',
            'aria-expanded': open,
          })}
        </span>
        {picker}
        {error && <span role='alert'>{error}</span>}
      </>
    );
  }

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
        {shown.map((reaction) => (
          <ReactionChip
            key={reaction.name}
            statusId={statusId}
            reaction={reaction}
            disabled={
              !me ||
              pending ||
              (limit !== 1 && !reaction.me && ownCount >= limit)
            }
            change={(name, remove) => {
              void change(name, remove);
            }}
          />
        ))}
        {me && (
          <button
            type='button'
            className='nofan-reactions__add'
            ref={setTarget}
            disabled={pending || (limit !== 1 && ownCount >= limit)}
            aria-expanded={open}
            aria-label={intl.formatMessage({
              id: 'status.react',
              defaultMessage: 'Add emoji reaction',
            })}
            onClick={() => {
              setOpen(!open);
            }}
          >
            <AddIcon width={18} height={18} aria-hidden='true' />
          </button>
        )}
      </div>
      {!detailed && reactions.length > shown.length && (
        <button
          type='button'
          className='nofan-reactions__more'
          onClick={() => {
            setExpanded(true);
          }}
        >
          <FormattedMessage
            id='status.more_reactions'
            defaultMessage='Show all reactions'
          />
        </button>
      )}
      {error && <span role='alert'>{error}</span>}
      {picker}
    </div>
  );
};
