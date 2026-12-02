import { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';

import { FormattedMessage, useIntl } from 'react-intl';

import { Link } from 'react-router-dom';

import type { Map as ImmutableMap } from 'immutable';

import {
  GavelIcon,
  ShieldStarIcon,
  HouseIcon,
  BellIcon,
  ChatCircleDotsIcon,
  BookmarkSimpleIcon,
  DotsThreeIcon,
  CaretDownIcon,
  PenNibIcon,
  UsersThreeIcon,
  StarIcon,
  GearIcon,
  ListBulletsIcon,
  HashIcon,
  StackIcon,
} from '@phosphor-icons/react';

import { AccountSwitcher } from '@/mastodon/components/account_switcher';
import type { AccountSwitcherHeaderProps } from '@/mastodon/components/account_switcher';
import { Avatar } from '@/mastodon/components/avatar';
import { Button, IconButton } from '@/mastodon/components/button';
import { DisplayName } from '@/mastodon/components/display_name';
import { useAccountHandle } from '@/mastodon/components/display_name/default';
import {
  Menu,
  MenuTrigger,
  MenuList,
  MenuItemLink,
  MenuItemDivider,
  MenuItemGroup,
} from '@/mastodon/components/menu';
import { FooterLinks } from '@/mastodon/features/navigation_panel/footer_links';
import { OnThisDayNavItem } from '@/mastodon/features/on_this_day/nav_item';
import { useAccount } from '@/mastodon/hooks/useAccount';
import { useIdentity } from '@/mastodon/identity_context';
import {
  canManageReports,
  canViewAdminDashboard,
} from '@/mastodon/permissions';
import { useAppSelector } from '@/mastodon/store';

import { AccountMenuItems } from './account_card_and_menu';
import { NavigationHeader } from './header';
import classes from './x_navigation.module.scss';
import { NavigationLink } from './x_navigation_link';

interface Props {
  siteName?: string;
  classic?: boolean;
  mode: 'static' | 'slide-out';
  multiColumn?: boolean;
  layoutNotice?: ReactNode;
  notificationsCount: number;
  onCompose: () => void;
  topSensor: ReactNode;
  bottomSensor: ReactNode;
  isScrolledToTop: boolean;
  exploreLink: ReactNode;
  publicFeedLink: ReactNode;
  customFeeds: { id: string; title: string }[];
  followedHashtags: { name: string }[];
}

const XNavigationMenuContext = createContext<
  Pick<Props, 'layoutNotice' | 'customFeeds' | 'followedHashtags'>
>({ customFeeds: [], followedHashtags: [] });

export const XNavigationPanel: React.FC<Props> = ({
  siteName,
  classic,
  mode,
  multiColumn,
  layoutNotice,
  notificationsCount,
  onCompose,
  topSensor,
  bottomSensor,
  isScrolledToTop,
  exploreLink,
  publicFeedLink,
  customFeeds,
  followedHashtags,
}) => {
  const intl = useIntl();
  const escapeFromMenu = useRef(false);
  const handleMenuKeyDown = useCallback<
    React.KeyboardEventHandler<HTMLElement>
  >((event) => {
    if (event.key === 'Escape') {
      escapeFromMenu.current = !!event.currentTarget.querySelector(
        'button[aria-expanded="true"]',
      );
    }
  }, []);
  const handleMenuKeyUp = useCallback<React.KeyboardEventHandler<HTMLElement>>(
    (event) => {
      // The drawer closes on keyup; let this Escape dismiss its submenu only.
      if (event.key === 'Escape' && escapeFromMenu.current) {
        event.stopPropagation();
        escapeFromMenu.current = false;
      }
    },
    [],
  );
  const { accountId } = useIdentity();
  const account = useAccount(accountId);
  const followRequests = useAppSelector(
    (state) =>
      (
        state.user_lists.getIn(['follow_requests', 'items']) as
          | ImmutableMap<string, unknown>
          | undefined
      )?.size ?? 0,
  );

  const menuContext = useMemo(
    () => ({ layoutNotice, customFeeds, followedHashtags }),
    [layoutNotice, customFeeds, followedHashtags],
  );

  return (
    <XNavigationMenuContext value={menuContext}>
      <nav
        className={classes.root}
        data-mode={mode}
        data-classic={classic || undefined}
        data-multi-column={multiColumn}
        onKeyDownCapture={handleMenuKeyDown}
        onKeyUpCapture={handleMenuKeyUp}
        aria-label={intl.formatMessage({
          id: 'navigation_bar.main',
          defaultMessage: 'Main',
        })}
      >
        {topSensor}
        <NavigationHeader
          siteName={siteName}
          classic={classic}
          isStuck={!isScrolledToTop}
          mode={mode}
          multiColumn={multiColumn}
        />
        {mode === 'slide-out' && <XNavigationAccount />}
        <ul className={classes.list}>
          <NavigationLink to='/home' iconComponent={HouseIcon}>
            <FormattedMessage id='tabs_bar.home' defaultMessage='Home' />
          </NavigationLink>
          {exploreLink}
          {classic && publicFeedLink}
          <NavigationLink
            to='/notifications'
            iconComponent={BellIcon}
            badgeCount={notificationsCount}
          >
            <FormattedMessage
              id='tabs_bar.notifications'
              defaultMessage='Notifications'
            />
          </NavigationLink>
          {classic && (
            <>
              <OnThisDayNavItem redesigned xStyle />
              <li role='separator' />
              <NavigationLink to='/lists' iconComponent={ListBulletsIcon}>
                <FormattedMessage id='column.lists' defaultMessage='Lists' />
              </NavigationLink>
              <NavigationLink to='/followed_tags' iconComponent={HashIcon}>
                <FormattedMessage
                  id='tabs_bar.followed_hashtags'
                  defaultMessage='Followed hashtags'
                />
              </NavigationLink>
              <NavigationLink to='/favourites' iconComponent={StarIcon}>
                <FormattedMessage
                  id='column.favourites'
                  defaultMessage='Favourites'
                />
              </NavigationLink>
            </>
          )}
          {classic && (
            <>
              <NavigationLink
                to='/bookmarks'
                iconComponent={BookmarkSimpleIcon}
              >
                <FormattedMessage
                  id='column.bookmarks'
                  defaultMessage='Bookmarks'
                />
              </NavigationLink>
              {account && (
                <NavigationLink
                  to={`/@${account.acct}/collections`}
                  iconComponent={StackIcon}
                >
                  <FormattedMessage
                    id='account.featured.collections'
                    defaultMessage='Collections'
                  />
                </NavigationLink>
              )}
            </>
          )}
          <NavigationLink
            to='/conversations'
            iconComponent={ChatCircleDotsIcon}
          >
            <FormattedMessage
              id='tabs_bar.messages'
              defaultMessage='Messages'
            />
          </NavigationLink>
          {!classic && (
            <NavigationLink to='/bookmarks' iconComponent={BookmarkSimpleIcon}>
              <FormattedMessage id='tabs_bar.saved' defaultMessage='Saved' />
            </NavigationLink>
          )}
          {!classic && <OnThisDayNavItem redesigned />}
          {!classic && publicFeedLink}
          {classic && (
            <>
              <li role='separator' />
              <NavigationLink
                as='a'
                href='/settings/preferences'
                iconComponent={GearIcon}
              >
                <FormattedMessage
                  id='tabs_bar.settings'
                  defaultMessage='Settings'
                />
              </NavigationLink>
            </>
          )}
          {(account?.locked || followRequests > 0) && (
            <NavigationLink
              to='/follow_requests'
              iconComponent={UsersThreeIcon}
              badgeCount={followRequests}
            >
              <FormattedMessage
                id='navigation_bar.follow_requests'
                defaultMessage='Follow requests'
              />
            </NavigationLink>
          )}
        </ul>
        {!classic && (
          <Button
            leadingIcon={PenNibIcon}
            onClick={onCompose}
            className={classes.post}
            size='lg'
            variant='solid'
          >
            <FormattedMessage id='tabs_bar.publish' defaultMessage='New Post' />
          </Button>
        )}
        <footer className={classes.footer}>
          {classic ? (
            <XNavigationMore />
          ) : (
            <>
              {mode !== 'slide-out' && <XNavigationAccount />}
              <FooterLinks multiColumn={multiColumn} />
            </>
          )}
        </footer>
        {bottomSensor}
      </nav>
    </XNavigationMenuContext>
  );
};

const XAccountMenuItems: React.FC = () => {
  const { permissions } = useIdentity();
  const { layoutNotice, customFeeds, followedHashtags } = useContext(
    XNavigationMenuContext,
  );
  return (
    <>
      {layoutNotice}
      <AccountMenuItems />
      {canViewAdminDashboard(permissions) && (
        <MenuItemLink as='a' href='/admin/dashboard' icon={GavelIcon}>
          <FormattedMessage
            id='navigation_bar.administration'
            defaultMessage='Administration'
          />
        </MenuItemLink>
      )}
      {canManageReports(permissions) && (
        <MenuItemLink as='a' href='/admin/reports' icon={ShieldStarIcon}>
          <FormattedMessage
            id='navigation_bar.moderation'
            defaultMessage='Moderation'
          />
        </MenuItemLink>
      )}
      <MenuItemDivider />
      <MenuItemGroup
        label={
          <FormattedMessage
            id='tabs_bar.custom_feeds'
            defaultMessage='Custom Feeds'
          />
        }
      >
        {customFeeds.map((feed) => (
          <MenuItemLink key={feed.id} to={`/lists/${feed.id}`}>
            {feed.title}
          </MenuItemLink>
        ))}
        <MenuItemLink to='/lists/new'>
          <FormattedMessage
            id='tabs_bar.create_custom_feed'
            defaultMessage='Create Feed'
          />
        </MenuItemLink>
      </MenuItemGroup>
      {followedHashtags.length > 0 && (
        <MenuItemGroup
          label={
            <FormattedMessage
              id='tabs_bar.followed_hashtags'
              defaultMessage='Followed Hashtags'
            />
          }
        >
          {followedHashtags.map((tag) => (
            <MenuItemLink key={tag.name} to={`/tags/${tag.name}`}>
              #{tag.name}
            </MenuItemLink>
          ))}
        </MenuItemGroup>
      )}
    </>
  );
};

const XNavigationMore: React.FC = () => (
  <Menu type='navigation'>
    <MenuTrigger as={Button} leadingIcon={DotsThreeIcon} variant='ghost'>
      <FormattedMessage id='status.more' defaultMessage='More' />
    </MenuTrigger>
    <MenuList placement='top' minWidth={220}>
      <XAccountMenuItems />
    </MenuList>
  </Menu>
);

export const XNavigationAccount: React.FC = () => (
  <AccountSwitcher header={XAccountHeader} />
);

const XAccountHeader: React.FC<AccountSwitcherHeaderProps> = ({
  profileProps,
  toggleProps,
}) => {
  const { accountId } = useIdentity();
  const account = useAccount(accountId);
  const handle = useAccountHandle(account);
  if (!account) return null;

  return (
    <div className={classes.account}>
      <Link
        {...profileProps}
        className={classes.profile}
        aria-label={`${account.display_name || account.username} (@${account.acct})`}
      >
        <Avatar account={account} size={40} />
        <span className={classes.identity}>
          <strong>
            <DisplayName variant='simple' account={account} />
          </strong>
          <span>{handle}</span>
        </span>
      </Link>
      <IconButton
        {...toggleProps}
        icon={CaretDownIcon}
        variant='ghost'
        className={classes.switch}
        size='sm'
      >
        <FormattedMessage
          id='account_switcher.switch'
          defaultMessage='Switch account'
        />
      </IconButton>
      <Menu type='navigation'>
        <MenuTrigger
          as={IconButton}
          icon={DotsThreeIcon}
          size='sm'
          className={classes.accountMore}
          variant='ghost'
        >
          <FormattedMessage
            id='tabs_bar.account_settings'
            defaultMessage='Account settings'
          />
        </MenuTrigger>
        <MenuList placement='top' minWidth={220}>
          <XAccountMenuItems />
        </MenuList>
      </Menu>
    </div>
  );
};
