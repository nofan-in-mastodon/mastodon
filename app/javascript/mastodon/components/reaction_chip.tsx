/* eslint-disable react/jsx-no-bind -- Local reaction and popover handlers. */
import { useEffect, useRef, useState } from 'react';

import { useIntl } from 'react-intl';

import { Link } from 'react-router-dom';

import { apiRequestGet } from '@/mastodon/api';
import type { ApiAccountJSON } from '@/mastodon/api_types/accounts';
import type { ApiStatusReactionJSON } from '@/mastodon/api_types/reactions';
import { Emoji } from '@/mastodon/components/emoji';
import {
  AnimateEmojiContext,
  CustomEmojiProvider,
} from '@/mastodon/components/emoji/context';
import { Popover } from '@/mastodon/components/popover';
import { useHovering } from '@/mastodon/hooks/useHovering';
import { autoPlayGif } from '@/mastodon/initial_state';

import type { DisplayReaction } from './reaction_rows';

interface AccountsPage {
  accounts: ApiAccountJSON[];
  next_max_id: string | null;
}

export const ReactionImage = ({
  reaction,
}: {
  reaction: ApiStatusReactionJSON;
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

export const ReactionChip = ({
  statusId,
  reaction,
  disabled,
  change,
}: {
  statusId: string;
  reaction: DisplayReaction;
  disabled: boolean;
  change: (name: string, remove: boolean) => void;
}) => {
  const intl = useIntl();
  const { hovering, handleMouseEnter, handleMouseLeave } =
    useHovering(autoPlayGif);
  const [mode, setMode] = useState<'hover' | 'click' | null>(null);
  const open = mode !== null;
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const [page, setPage] = useState<AccountsPage | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);
  const count = useRef<HTMLButtonElement>(null);
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const path =
    `v1/statuses/${statusId}/reactions/${encodeURIComponent(reaction.name)}/accounts` as const;
  const title = intl.formatMessage({
    id: 'status.reaction_accounts',
    defaultMessage: 'People who reacted',
  });
  useEffect(() => {
    if (!open) return;
    let active = true;
    void apiRequestGet<AccountsPage>(
      path,
      reaction.merged ? { merged: true } : undefined,
    )
      .then((data) => {
        if (active) setPage(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, path, reaction.merged]);
  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
    },
    [],
  );

  const cancelHoverClose = () => {
    clearTimeout(closeTimer.current);
  };
  const scheduleHoverClose = () => {
    if (mode !== 'hover') return;
    cancelHoverClose();
    // Give the pointer time to cross the gap between the count and the panel.
    closeTimer.current = setTimeout(() => {
      setMode((current) => (current === 'hover' ? null : current));
    }, 220);
  };
  const showAccounts = (nextMode: 'hover' | 'click') => {
    if (open) return;
    setPage(null);
    setError(false);
    setLoading(true);
    setMode(nextMode);
  };
  const more = async () => {
    if (!page?.next_max_id || loading) return;
    setLoading(true);
    setError(false);
    try {
      const data = await apiRequestGet<AccountsPage>(path, {
        max_id: page.next_max_id,
        merged: reaction.merged || undefined,
      });
      setPage({
        accounts: [...page.accounts, ...data.accounts],
        next_max_id: data.next_max_id,
      });
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };
  return (
    <span
      className={`nofan-reactions__chip${reaction.me ? ' nofan-reactions__chip--own' : ''}`}
      ref={setAnchor}
      data-wxw-emoji-preview='off'
    >
      <button
        type='button'
        className='nofan-reactions__item'
        aria-pressed={!!reaction.me}
        aria-label={`${reaction.name}: ${reaction.count}`}
        title={reaction.name}
        disabled={disabled}
        onMouseEnter={() => {
          handleMouseEnter();
          if (mode === 'hover') {
            cancelHoverClose();
            setMode(null);
          }
        }}
        onMouseLeave={handleMouseLeave}
        onClick={() => {
          setMode(null);
          change(reaction.ownName ?? reaction.name, !!reaction.me);
        }}
      >
        <AnimateEmojiContext.Provider value={hovering}>
          <ReactionImage reaction={reaction} />
        </AnimateEmojiContext.Provider>
      </button>
      <button
        type='button'
        className='nofan-reactions__count'
        ref={count}
        aria-label={`${title}: ${reaction.name} (${reaction.count})`}
        aria-expanded={open}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return;
          cancelHoverClose();
          showAccounts('hover');
        }}
        onPointerLeave={scheduleHoverClose}
        onClick={() => {
          cancelHoverClose();
          if (mode === 'click') setMode(null);
          else if (mode === 'hover') setMode('click');
          else showAccounts('click');
        }}
      >
        {reaction.count}
      </button>
      <Popover
        isOpen={open}
        reference={anchor}
        popoverElement={panel}
        placement='top-start'
        offset={4}
        onClose={(event) => {
          cancelHoverClose();
          setMode(null);
          if (mode === 'click' && event instanceof KeyboardEvent)
            count.current?.focus();
        }}
      >
        {({ props }) => (
          <div
            {...props}
            ref={setPanel}
            role='dialog'
            aria-label={title}
            className='nofan-reactions__accounts'
            onPointerEnter={cancelHoverClose}
            onPointerLeave={scheduleHoverClose}
            data-wxw-emoji-preview='off'
          >
            <div className='nofan-reactions__preview'>
              <ReactionImage reaction={reaction} />
              <small>{reaction.name}</small>
            </div>
            <div className='nofan-reactions__people'>
              {loading && !page && <span role='status'>…</span>}
              {page?.accounts.map((a) => (
                <Link key={a.id} to={`/@${a.acct}`}>
                  <img
                    src={a.avatar_static}
                    alt=''
                    width={24}
                    height={24}
                    loading='lazy'
                  />
                  <span>
                    {a.display_name || a.username}
                    <small>@{a.acct}</small>
                  </span>
                </Link>
              ))}
              {page && !page.accounts.length && (
                <span>
                  {intl.formatMessage({
                    id: 'status.no_reaction_accounts',
                    defaultMessage: 'No accounts to display',
                  })}
                </span>
              )}
              {error && (
                <span role='alert'>
                  {intl.formatMessage({
                    id: 'status.reaction_accounts_error',
                    defaultMessage:
                      'Could not load accounts. Close and reopen to retry.',
                  })}
                </span>
              )}
              {page?.next_max_id && (
                <button
                  type='button'
                  disabled={loading}
                  onClick={() => {
                    void more();
                  }}
                >
                  {intl.formatMessage({
                    id: 'status.load_more_reactions',
                    defaultMessage: 'Load more',
                  })}
                </button>
              )}
            </div>
          </div>
        )}
      </Popover>
    </span>
  );
};
