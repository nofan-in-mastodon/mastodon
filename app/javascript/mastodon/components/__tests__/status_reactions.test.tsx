import type { ApiStatusReactionJSON } from '@/mastodon/api_types/reactions';
/* eslint-disable react/jsx-no-bind -- Inline handlers in the test picker mock. */
import type * as InitialState from '@/mastodon/initial_state';
import type * as Store from '@/mastodon/store';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@/testing/rendering';

import { StatusReactions } from '../status_reactions';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  put: vi.fn(),
  get: vi.fn(),
  dispatch: vi.fn(),
  enabled: true,
  merge: 'auto',
  status: {
    id: '10',
    reactions: [{ name: '😂', count: 2, me: false }] as ApiStatusReactionJSON[],
  },
}));
vi.mock('@/mastodon/api', async (original) => ({
  ...(await original<object>()),
  apiRequestPost: mocks.post,
  apiRequestPut: mocks.put,
  apiRequestGet: mocks.get,
}));
vi.mock('@/mastodon/hooks/useStatus', () => ({
  useStatus: () => mocks.status,
}));
vi.mock('@/mastodon/initial_state', async (original) => ({
  ...(await original<typeof InitialState>()),
  me: '1',
  initialState: {
    compose: {},
    accounts: {},
    settings: {},
    meta: {
      get reactions_enabled() {
        return mocks.enabled;
      },
      max_reactions: 1,
      get reaction_bar_merge() {
        return mocks.merge;
      },
    },
  },
}));
vi.mock('@/mastodon/store', async (original) => ({
  ...(await original<typeof Store>()),
  useAppDispatch: () => mocks.dispatch,
  useAppSelector: () => [],
}));
vi.mock('@/mastodon/components/emoji', () => ({
  Emoji: ({ code }: { code: string }) => <span>{code}</span>,
}));
vi.mock('@/mastodon/components/emoji/context', async (original) => ({
  ...(await original<object>()),
  CustomEmojiProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
vi.mock('@/mastodon/features/emoji/emoji_picker', () => ({
  Picker: ({
    onClick,
  }: {
    onClick: (emoji: { native: string; id?: string }) => void;
  }) => (
    <>
      <button
        type='button'
        onClick={() => {
          onClick({ native: '❤️' });
        }}
      >
        pick heart
      </button>
      <button
        type='button'
        onClick={() => {
          onClick({ native: '', id: 'localcat' });
        }}
      >
        pick localcat
      </button>
    </>
  ),
}));

beforeEach(() => {
  mocks.enabled = true;
  mocks.merge = 'auto';
  mocks.status = { id: '10', reactions: [{ name: '😂', count: 2, me: false }] };
  mocks.post.mockReset().mockResolvedValue({ id: '10', reactions: [] });
  mocks.put.mockReset().mockResolvedValue({ id: '10', reactions: [] });
  mocks.get.mockReset().mockResolvedValue({ accounts: [], next_max_id: null });
  mocks.dispatch.mockReset();
});
afterEach(() => {
  cleanup();
});

it('does not render when the administrator switch is off', () => {
  mocks.enabled = false;
  render(<StatusReactions statusId='10' />);
  expect(screen.queryByRole('button')).toBeNull();
});
it('adds a reaction through the native API and imports the server response', async () => {
  render(<StatusReactions statusId='10' />);
  fireEvent.click(screen.getByRole('button', { name: '😂: 2' }));
  await waitFor(() => {
    expect(mocks.put).toHaveBeenCalledWith('v1/statuses/10/react/%F0%9F%98%82');
  });
  await waitFor(() => {
    expect(mocks.dispatch).toHaveBeenCalled();
  });
});
it('removes its own reaction and prevents duplicate clicks in flight', () => {
  const reaction = mocks.status.reactions[0];
  if (reaction) reaction.me = true;
  mocks.post.mockReturnValue(
    new Promise(() => {
      /* Intentionally unresolved while asserting in-flight state. */
    }),
  );
  render(<StatusReactions statusId='10' />);
  const button = screen.getByRole('button', { name: '😂: 2' });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(mocks.post).toHaveBeenCalledTimes(1);
  expect(mocks.post).toHaveBeenCalledWith(
    'v1/statuses/10/unreact/%F0%9F%98%82',
  );
});
it('retains the displayed count when the server rejects a request', async () => {
  mocks.put.mockRejectedValue(new Error('quota'));
  render(<StatusReactions statusId='10' />);
  fireEvent.click(screen.getByRole('button', { name: '😂: 2' }));
  await waitFor(() => {
    expect(screen.getByRole('alert')).toBeTruthy();
  });
  expect(screen.getByRole('button', { name: '😂: 2' })).toBeTruthy();
  expect(mocks.dispatch).not.toHaveBeenCalled();
});
it('keeps the picker enabled at the quota to allow a replacement', () => {
  const reaction = mocks.status.reactions[0];
  if (reaction) reaction.me = true;
  render(<StatusReactions statusId='10' />);
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Add emoji reaction',
    }).disabled,
  ).toBe(false);
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: '😂: 2' }).disabled,
  ).toBe(false);
});

it('selects an emoji from the existing picker and submits the actual reaction', async () => {
  const style = document.createElement('style');
  style.textContent = '[popover] { display: block !important; }';
  document.head.append(style);
  render(<StatusReactions statusId='10' />);
  fireEvent.click(screen.getByRole('button', { name: 'Add emoji reaction' }));
  const pick = await screen.findByText('pick heart');
  fireEvent.click(pick);
  await waitFor(() => {
    expect(mocks.put).toHaveBeenCalledWith(
      'v1/statuses/10/react/%E2%9D%A4%EF%B8%8F',
    );
  });
  style.remove();
});

it('uses the shortcode when a custom emoji has an empty native field', async () => {
  const style = document.createElement('style');
  style.textContent = '[popover] { display: block !important; }';
  document.head.append(style);
  render(<StatusReactions statusId='10' />);
  fireEvent.click(screen.getByRole('button', { name: 'Add emoji reaction' }));
  fireEvent.click(await screen.findByText('pick localcat'));
  await waitFor(() => {
    expect(mocks.put).toHaveBeenCalledWith('v1/statuses/10/react/localcat');
  });
  style.remove();
});

it('allows Escape from the picker to close the popover', async () => {
  const style = document.createElement('style');
  style.textContent = '[popover] { display: block !important; }';
  document.head.append(style);
  render(<StatusReactions statusId='10' />);
  fireEvent.click(screen.getByRole('button', { name: 'Add emoji reaction' }));
  const pick = await screen.findByText('pick heart');
  fireEvent.keyDown(pick, { key: 'Escape', code: 'Escape', keyCode: 27 });
  fireEvent.keyUp(pick, { key: 'Escape', code: 'Escape', keyCode: 27 });
  await waitFor(() => {
    expect(screen.queryByText('pick heart')).toBeNull();
  });
  style.remove();
});

it('loads the selected emoji accounts when the count is clicked', async () => {
  render(<StatusReactions statusId='10' />);
  fireEvent.click(
    screen.getByRole('button', { name: 'People who reacted: 😂 (2)' }),
  );
  await waitFor(() => {
    expect(mocks.get).toHaveBeenCalledWith(
      'v1/statuses/10/reactions/%F0%9F%98%82/accounts',
      undefined,
    );
  });
  expect(mocks.post).not.toHaveBeenCalled();
  expect(mocks.put).not.toHaveBeenCalled();
});

it('hides an empty timeline row by default while retaining the detail picker', () => {
  mocks.status.reactions = [];
  const { rerender } = render(<StatusReactions statusId='10' />);
  expect(screen.queryByRole('button')).toBeNull();
  rerender(<StatusReactions statusId='10' detailed />);
  expect(
    screen.getByRole('button', { name: 'Add emoji reaction' }),
  ).toBeTruthy();
});

it.each([
  ['auto', false, true],
  ['auto', true, false],
  ['always', false, true],
  ['always', true, true],
  ['separate', false, false],
  ['separate', true, false],
])(
  'renders %s (detail=%s) with matching sources grouped=%s',
  (mode, detailed, grouped) => {
    mocks.merge = mode;
    mocks.status.reactions = [
      { name: 'cat', count: 2 },
      { name: 'cat@a.example', count: 3, match: true, me: true },
      { name: 'cat@b.example', count: 4 },
    ];
    render(<StatusReactions statusId='10' detailed={detailed} />);
    expect(
      screen.getByRole('button', { name: 'cat@b.example: 4' }),
    ).toBeTruthy();
    if (grouped) {
      expect(
        screen
          .getByRole('button', { name: 'cat: 5' })
          .getAttribute('aria-pressed'),
      ).toBe('true');
      expect(
        screen.queryByRole('button', { name: 'cat@a.example: 3' }),
      ).toBeNull();
    } else {
      expect(screen.getByRole('button', { name: 'cat: 2' })).toBeTruthy();
      expect(
        screen.getByRole('button', { name: 'cat@a.example: 3' }),
      ).toBeTruthy();
    }
  },
);

it('requests the merged responder list and removes the original remote response', async () => {
  mocks.status.reactions = [
    { name: 'cat', count: 2 },
    { name: 'cat@a.example', count: 3, match: true, me: true },
  ];
  render(<StatusReactions statusId='10' />);
  fireEvent.click(
    screen.getByRole('button', { name: 'People who reacted: cat (5)' }),
  );
  await waitFor(() => {
    expect(mocks.get).toHaveBeenCalledWith(
      'v1/statuses/10/reactions/cat/accounts',
      { merged: true },
    );
  });
  fireEvent.click(screen.getByRole('button', { name: 'cat: 5' }));
  await waitFor(() => {
    expect(mocks.post).toHaveBeenCalledWith(
      'v1/statuses/10/unreact/cat%40a.example',
    );
  });
});
