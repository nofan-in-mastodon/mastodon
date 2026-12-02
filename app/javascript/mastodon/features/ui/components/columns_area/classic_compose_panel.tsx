import { useIntl } from 'react-intl';

import { AccountSwitcher } from '@/mastodon/components/account_switcher';
import { Search } from '@/mastodon/components/search';
import { ComposeForm } from '@/mastodon/features/compose/form';
import { FooterLinks } from '@/mastodon/features/navigation_panel/footer_links';

import classes from './styles.module.scss';

export const ClassicComposePanel: React.FC<{ showComposer: boolean }> = ({
  showComposer,
}) => {
  const intl = useIntl();

  return (
    <aside className={classes.classicCompose}>
      <Search singleColumn context='sidebar' />
      <AccountSwitcher size={46} />
      {showComposer && (
        <ComposeForm
          embedded
          aria-label={intl.formatMessage({
            id: 'tabs_bar.publish',
            defaultMessage: 'New Post',
          })}
        />
      )}
      <footer>
        <FooterLinks />
      </footer>
    </aside>
  );
};
