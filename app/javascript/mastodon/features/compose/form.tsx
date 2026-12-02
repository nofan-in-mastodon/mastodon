import type React from 'react';
import { useCallback, useEffect, useId, useState } from 'react';

import { FormattedMessage } from 'react-intl';

import classNames from 'classnames';

import { WarningIcon } from '@phosphor-icons/react';

import {
  changeComposeSpoilerText,
  insertEmojiCompose,
} from '@/mastodon/actions/compose';
import { IconButton } from '@/mastodon/components/button';
import type { OnEmojiPick } from '@/mastodon/components/emoji/picker';
import { normalizeKey } from '@/mastodon/components/hotkeys/utils';
import {
  closeComposer,
  getComposerTextarea,
  selectComposerIsChanged,
  submitComposer,
} from '@/mastodon/reducers/slices/composer';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';

import { ComposeAttachments } from './components/attachments';
import { ComposeContentType } from './components/content_type';
import { ComposeFooter } from './components/footer';
import { ComposeFormHeader } from './components/header';
import { ComposeHints } from './components/hints';
import { LanguageButton } from './components/language';
import { ComposeReply } from './components/reply';
import {
  selectComposePrivacy,
  selectComposeSensitive,
} from './components/selectors';
import { ComposeSensitiveField } from './components/sensitive';
import { ComposeSettingsMenu } from './components/settings';
import { ComposeTextarea } from './components/textarea';
import { ComposeVisibility } from './components/visibility';
import classes from './styles.module.scss';

interface ComposeFormProps {
  autoFocus?: boolean;
  headless?: boolean;
  embedded?: boolean;
  className?: string;
  noMinimize?: boolean;
  redirectOnSuccess?: boolean;
}

export const ComposeForm: React.FC<
  ComposeFormProps & React.ComponentPropsWithRef<'form'>
> = ({
  autoFocus,
  headless,
  embedded,
  className,
  noMinimize,
  redirectOnSuccess,
  ...props
}) => {
  const visibility = useAppSelector(selectComposePrivacy);
  const { sensitiveText } = useAppSelector(selectComposeSensitive);
  const [warningOpen, setWarningOpen] = useState(false);
  const showWarning = warningOpen || !!sensitiveText;
  const dispatch = useAppDispatch();
  const toggleWarning = useCallback(() => {
    if (showWarning) {
      dispatch(changeComposeSpoilerText(''));
    }
    setWarningOpen(!showWarning);
  }, [dispatch, showWarning]);

  const { onEmojiPick, onSubmit } = useComposeHandlers({
    redirectOnSuccess,
    headless,
    embedded,
  });

  const titleId = useId();
  const hintsId = useId();

  return (
    <form
      {...props}
      role={embedded ? 'form' : 'dialog'}
      onSubmit={onSubmit}
      aria-labelledby={!headless && !embedded ? titleId : undefined}
      className={classNames(
        className,
        classes.root,
        headless && classes.headless,
        embedded && classes.embedded,
        visibility === 'direct' && classes.background,
      )}
    >
      {!headless && !embedded && (
        <ComposeFormHeader id={titleId} noMinimize={noMinimize} />
      )}

      <div className={classes.toolbar}>
        <ComposeVisibility
          className={embedded ? undefined : classes.flexGrowWrap}
          embedded={embedded}
        />

        <LanguageButton embedded={embedded} />

        {!embedded && (
          <>
            <ComposeContentType />
            <ComposeSettingsMenu />
          </>
        )}
      </div>

      <ComposeTextarea
        autoFocus={autoFocus}
        aria-describedby={hintsId}
        beforeTextArea={
          <>
            <ComposeReply />

            {(!embedded || showWarning) && <ComposeSensitiveField />}
          </>
        }
      >
        <ComposeAttachments className={classes.attachments} />
        <ComposeHints id={hintsId} />
      </ComposeTextarea>

      <ComposeFooter
        onEmojiPick={onEmojiPick}
        embeddedControls={
          embedded && (
            <>
              <IconButton
                icon={WarningIcon}
                size='sm'
                aria-pressed={showWarning}
                onClick={toggleWarning}
              >
                <FormattedMessage
                  id='compose.sensitive.toggle'
                  defaultMessage='Add content warning'
                />
              </IconButton>
              <ComposeContentType iconOnly />
              <ComposeSettingsMenu />
            </>
          )
        }
      />
    </form>
  );
};

const allowedAroundShortCode =
  '><\u0085\u0020\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u202f\u205f\u3000\u2028\u2029\u0009\u000a\u000b\u000c\u000d';

function useComposeHandlers({
  redirectOnSuccess,
  headless,
  embedded,
}: {
  redirectOnSuccess?: boolean;
  headless?: boolean;
  embedded?: boolean;
}) {
  const text = useAppSelector((state) => state.compose.get('text') as string);

  const dispatch = useAppDispatch();

  const isModalOpen = useAppSelector((state) => state.modal.stack.size > 0);
  const isComposerChanged = useAppSelector(selectComposerIsChanged);
  useEffect(() => {
    function escapeComposer(event: KeyboardEvent) {
      const key = normalizeKey(event.key);
      if (key !== 'escape' || isModalOpen || embedded) {
        return;
      }

      if (!event.defaultPrevented) {
        dispatch(closeComposer());
      }
    }

    function closePage(event: BeforeUnloadEvent) {
      if (isComposerChanged && !headless) {
        event.preventDefault();
        return true;
      }
      return;
    }

    document.addEventListener('keydown', escapeComposer);
    window.addEventListener('beforeunload', closePage);
    return () => {
      document.removeEventListener('keydown', escapeComposer);
      window.removeEventListener('beforeunload', closePage);
    };
  }, [dispatch, embedded, headless, isComposerChanged, isModalOpen]);

  const onEmojiPick: OnEmojiPick = useCallback(
    (emoji) => {
      const position = getComposerTextarea()?.selectionStart ?? 0;
      const beforePosition = text[position - 1];
      const needsSpace =
        'custom' in emoji &&
        !!emoji.custom &&
        !!beforePosition &&
        !allowedAroundShortCode.includes(beforePosition);
      dispatch(insertEmojiCompose(position, emoji, needsSpace));
    },
    [dispatch, text],
  );

  // Submit status
  const onSubmit = useCallback(
    (event?: React.SubmitEvent) => {
      if (event?.defaultPrevented) {
        return false;
      }
      dispatch(
        submitComposer({
          redirectOnSuccess,
        }),
      );

      event?.preventDefault();
      return false;
    },
    [dispatch, redirectOnSuccess],
  );

  return {
    onSubmit,
    onEmojiPick,
  };
}
