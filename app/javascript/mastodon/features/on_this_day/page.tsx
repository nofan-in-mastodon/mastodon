import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties, FC } from 'react';

import { FormattedMessage, useIntl } from 'react-intl';

import { useHistory } from 'react-router';

import { Helmet } from '@unhead/react/helmet';

import { Button } from '@/mastodon/components/button';
import { Column } from '@/mastodon/components/column';
import { ColumnHeader } from '@/mastodon/components/column_header';
import { Icon } from '@/mastodon/components/icon';
import { Scrollable } from '@/mastodon/components/scrollable_list/components';
import { Status } from '@/mastodon/components/status';
import { useColumnsContext } from '@/mastodon/features/ui/util/columns_context';
import { openNewComposer } from '@/mastodon/reducers/slices/composer';
import {
  fetchOnThisDayData,
  fetchOnThisDayState,
} from '@/mastodon/reducers/slices/on_this_day';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';
import HistoryIcon from '@/material-icons/400-24px/history.svg?react';

import styles from './page.module.scss';

const skeletonRows = [0, 1, 2];
const pendingMessageDelay = 10_000;

export const OnThisDayPage: FC = () => {
  const intl = useIntl();
  const history = useHistory();
  const { multiColumn } = useColumnsContext();
  const Content = multiColumn ? Scrollable : Fragment;
  const dispatch = useAppDispatch();
  const { state, date, data, error } = useAppSelector((s) => s.onThisDay);

  // Fetch full data when state becomes ready
  useEffect(() => {
    if (!data && !error && state === 'ready') {
      void dispatch(fetchOnThisDayData());
    }
  }, [dispatch, data, state, error]);

  const years = useMemo(() => {
    if (!data?.years) return [];
    return Object.keys(data.years).sort((a, b) => Number(b) - Number(a));
  }, [data]);

  const totalCount = useMemo(() => {
    if (!data?.years) return 0;
    return Object.values(data.years).reduce(
      (sum, statusIds) => sum + statusIds.length,
      0,
    );
  }, [data]);

  const formattedDate = useMemo(() => {
    if (!date) return null;
    // Parse as local noon to avoid timezone boundary issues with ISO dates
    return intl.formatDate(new Date(`${date}T12:00:00`), {
      month: 'long',
      day: 'numeric',
    });
  }, [date, intl]);

  const isLoading =
    !data && !error && state !== 'empty' && state !== 'disabled';

  // Polls must not restart the grace period or leave an endless skeleton when
  // generation is delayed. Keep polling, but distinguish waiting from no memories.
  const pendingDate = isLoading && state === 'pending' ? date : undefined;
  const [delayedPendingDate, setDelayedPendingDate] = useState<string>();
  useEffect(() => {
    if (!pendingDate) return;
    const timer = window.setTimeout(() => {
      setDelayedPendingDate(pendingDate);
    }, pendingMessageDelay);
    return () => {
      window.clearTimeout(timer);
    };
  }, [pendingDate]);
  const showPending = !!pendingDate && delayedPendingDate === pendingDate;

  const showError = error && !data;

  const showDisabled = state === 'disabled' && !data && !error;

  const handleRetry = useCallback(() => {
    void dispatch(fetchOnThisDayState()).then((action) => {
      if (
        fetchOnThisDayState.fulfilled.match(action) &&
        action.payload.state === 'ready'
      ) {
        void dispatch(fetchOnThisDayData());
      }
    });
  }, [dispatch]);

  const handleEnable = useCallback(() => {
    history.push('/settings/preferences');
  }, [history]);

  const handleWrite = useCallback(() => {
    history.push('/home');
    dispatch(openNewComposer({}));
  }, [dispatch, history]);

  const pageTitle = intl.formatMessage({
    id: 'on_this_day.page.title',
    defaultMessage: 'On This Day',
  });

  return (
    <Column bindToDocument={!multiColumn}>
      <ColumnHeader title={pageTitle} withBackButton='auto' />

      <Content>
        {showPending ? (
          <div className={styles.wrapper}>
            <Helmet>
              <title>{pageTitle}</title>
            </Helmet>
            <div className={styles.emptyState} role='status'>
              <Icon
                id='history'
                icon={HistoryIcon}
                className={styles.emptyIcon}
              />
              <h1>{pageTitle}</h1>
              <p className={styles.emptyMessage}>
                <FormattedMessage
                  id='on_this_day.page.pending'
                  defaultMessage="Your memories are still being prepared. They'll appear automatically when ready. You can also try again in a moment."
                />
              </p>
              <div className={styles.emptyAction}>
                <Button onClick={handleRetry}>
                  {intl.formatMessage({
                    id: 'on_this_day.page.retry',
                    defaultMessage: 'Retry',
                  })}
                </Button>
              </div>
            </div>
          </div>
        ) : isLoading ? (
          <div className={styles.wrapper} role='status' aria-label='Loading'>
            <div className={styles.skeletonHeader} />
            <div className={styles.skeletonSummary} />
            {skeletonRows.map((row) => (
              <div key={row} className={styles.skeletonRow}>
                <div className={styles.skeletonDivider} />
                <div className={styles.skeletonCard} />
                <div className={styles.skeletonCard} />
              </div>
            ))}
          </div>
        ) : showError ? (
          <div className={styles.wrapper}>
            <Helmet>
              <title>{pageTitle}</title>
            </Helmet>
            <div className={styles.emptyState}>
              <Icon
                id='history'
                icon={HistoryIcon}
                className={styles.emptyIcon}
              />
              <h1 className={styles.heading}>
                <FormattedMessage
                  id='on_this_day.page.heading'
                  defaultMessage='On This Day'
                />
              </h1>
              <p className={styles.emptyMessage}>
                <FormattedMessage
                  id='on_this_day.page.error'
                  defaultMessage="Couldn't find this day's memories. Try again?"
                />
              </p>
              <div className={styles.emptyAction}>
                <Button onClick={handleRetry}>
                  {intl.formatMessage({
                    id: 'on_this_day.page.retry',
                    defaultMessage: 'Retry',
                  })}
                </Button>
              </div>
            </div>
          </div>
        ) : showDisabled ? (
          <div className={styles.wrapper}>
            <Helmet>
              <title>{pageTitle}</title>
            </Helmet>
            <div className={styles.emptyState}>
              <Icon
                id='history'
                icon={HistoryIcon}
                className={styles.emptyIcon}
              />
              <h1 className={styles.heading}>
                <FormattedMessage
                  id='on_this_day.page.heading'
                  defaultMessage='On This Day'
                />
              </h1>
              <p className={styles.emptyMessage}>
                <FormattedMessage
                  id='on_this_day.page.disabled'
                  defaultMessage="On This Day isn't on yet. Once enabled, you'll be reminded of this day's posts every year."
                />
              </p>
              <div className={styles.emptyAction}>
                <Button onClick={handleEnable}>
                  {intl.formatMessage({
                    id: 'on_this_day.page.enable',
                    defaultMessage: 'Enable in preferences',
                  })}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className={styles.wrapper}>
            <Helmet>
              <title>{pageTitle}</title>
            </Helmet>

            <header className={styles.hero}>
              {formattedDate ? (
                <h1 className={styles.heroDate}>{formattedDate}</h1>
              ) : (
                <h1 className={styles.heroDate}>
                  <FormattedMessage
                    id='on_this_day.page.heading'
                    defaultMessage='On This Day'
                  />
                </h1>
              )}
              {totalCount > 0 && (
                <p className={styles.heroSummary}>
                  <FormattedMessage
                    id='on_this_day.page.summary'
                    defaultMessage='On this day, you left {count, plural, one {# memory} other {# memories}} on <brand>Mastodon</brand>'
                    values={{
                      count: totalCount,
                      brand: (chunks) => <span translate='no'>{chunks}</span>,
                    }}
                  />
                </p>
              )}
            </header>

            {years.length === 0 ? (
              <div className={styles.emptyState}>
                <p className={styles.emptyMessage}>
                  <FormattedMessage
                    id='on_this_day.page.empty'
                    defaultMessage='You left no trace on nofan this day. Why not write something now?'
                  />
                </p>
                <div className={styles.emptyAction}>
                  <Button onClick={handleWrite}>
                    {intl.formatMessage({
                      id: 'on_this_day.page.write',
                      defaultMessage: 'Post something',
                    })}
                  </Button>
                </div>
              </div>
            ) : (
              years.map((year, index) => (
                <section
                  key={year}
                  className={styles.yearSection}
                  style={
                    { '--reveal-delay': `${index * 60}ms` } as CSSProperties
                  }
                >
                  <h2 className={styles.yearDivider}>{year}</h2>
                  <div className={styles.statusList}>
                    {data?.years[year]?.map((statusId) => (
                      <Status key={statusId} id={statusId} showActions />
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </Content>
    </Column>
  );
};

// eslint-disable-next-line import/no-default-export -- Used by async components.
export default OnThisDayPage;
