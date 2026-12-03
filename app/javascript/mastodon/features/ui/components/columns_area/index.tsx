import { useCallback, useLayoutEffect, useRef } from 'react';

import classNames from 'classnames';
import { useRouteMatch } from 'react-router';

import { ComposeButton } from '@/mastodon/features/compose/trigger';
import { DiscoveryPanel } from '@/mastodon/features/discovery_panel';
import { NavigationPanel } from '@/mastodon/features/navigation_panel';
import { MobileNavigation } from '@/mastodon/features/navigation_panel/mobile_nav';
import { useScrollSensor } from '@/mastodon/hooks/useScrollSensor';
import { useStorageState } from '@/mastodon/hooks/useStorage';
import { useIdentity } from '@/mastodon/identity_context';
import { isClassicUi, isXUi } from '@/mastodon/initial_state';
import {
  selectComposerIsChanged,
  showComposer,
} from '@/mastodon/reducers/slices/composer';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';
import { Footer } from 'mastodon/features/custom_homepage/components/footer';

import { useBreakpoint } from '../../hooks/useBreakpoint';
import { ClassicLayoutContext } from '../../util/columns_context';

import { ClassicComposePanel } from './classic_compose_panel';
import { MultiColumnContent } from './multi_column_content';
import classes from './styles.module.scss';
import multiColClasses from './styles_multi_column.module.scss';

export const ColumnsArea: React.FC<{
  singleColumn?: boolean;
  minimalShell?: boolean;
  children: React.ReactElement | React.ReactElement[];
  ref?: React.Ref<HTMLDivElement>;
}> = ({ children, minimalShell, singleColumn, ref }) => {
  const isMobile = useBreakpoint('openable');

  const { accountId, signedIn } = useIdentity();
  const shouldFocusToggleButtonRef = useRef(false);
  const narrow = useBreakpoint('full');
  const standaloneCompose = !!useRouteMatch({
    path: ['/publish', '/statuses/new'],
    exact: true,
  });
  const classicLayout =
    isClassicUi && signedIn && singleColumn && !minimalShell && !narrow;
  const embeddedCompose = !!classicLayout && !standaloneCompose;
  const wasEmbedded = useRef(embeddedCompose);
  const dispatch = useAppDispatch();
  const hasDraft = useAppSelector(selectComposerIsChanged);

  useLayoutEffect(() => {
    if (
      wasEmbedded.current &&
      !embeddedCompose &&
      !standaloneCompose &&
      hasDraft
    ) {
      dispatch(showComposer());
    }
    wasEmbedded.current = embeddedCompose;
  }, [dispatch, embeddedCompose, hasDraft, standaloneCompose]);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useStorageState<boolean>(
    `navigation-sidebar-collapsed${singleColumn ? '' : '-multi-column'}`,
    singleColumn ? false : true,
    { prefix: accountId },
  );
  const toggleIsCollapsed = useCallback(() => {
    shouldFocusToggleButtonRef.current = true;
    setIsSidebarCollapsed(!isSidebarCollapsed);
  }, [isSidebarCollapsed, setIsSidebarCollapsed]);

  const multiColScrollSensor = useScrollSensor();

  if (minimalShell) {
    return (
      <div ref={ref} className={classNames(classes.root, classes.rootMinimal)}>
        {isMobile && <MobileNavigation />}
        <div className={classes.main}>
          <div>{children}</div>

          <Footer />
        </div>
      </div>
    );
  }

  if (singleColumn) {
    const navigation = (
      <div className={classes.navigationWrapper}>
        <NavigationPanel
          classic={classicLayout}
          collapsed={isXUi || classicLayout ? false : isSidebarCollapsed}
          onToggleCollapsed={toggleIsCollapsed}
          shouldFocusToggleButtonRef={shouldFocusToggleButtonRef}
        />
      </div>
    );

    return (
      <div
        ref={ref}
        className={classNames(classes.root, classicLayout && classes.classic)}
        data-classic-layout={classicLayout || undefined}
        data-collapsed={isXUi || classicLayout ? false : isSidebarCollapsed}
      >
        {classicLayout && (
          <ClassicComposePanel showComposer={embeddedCompose} />
        )}
        {!classicLayout && navigation}
        {!classicLayout &&
          (isMobile ? <MobileNavigation /> : <ComposeButton />)}

        <main className={classes.main}>
          <ClassicLayoutContext value={!!classicLayout}>
            {children}
          </ClassicLayoutContext>
        </main>
        {classicLayout && navigation}
        {isXUi && (
          <aside className={classes.discoveryWrapper}>
            <DiscoveryPanel />
          </aside>
        )}
      </div>
    );
  }

  return (
    <main
      ref={ref}
      className={multiColClasses.root}
      data-collapsed={isXUi ? false : isSidebarCollapsed}
    >
      <div
        className={multiColClasses.navigationWrapper}
        data-is-scrolled={!multiColScrollSensor.isInViewport}
      >
        <NavigationPanel
          multiColumn
          collapsed={isXUi ? false : isSidebarCollapsed}
          onToggleCollapsed={toggleIsCollapsed}
          shouldFocusToggleButtonRef={shouldFocusToggleButtonRef}
        />
      </div>
      {multiColScrollSensor.sensor}
      <ComposeButton />
      <MultiColumnContent>{children}</MultiColumnContent>
    </main>
  );
};
