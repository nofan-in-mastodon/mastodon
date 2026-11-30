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
  status: { id: '10', reactions: [{ name: '😂', count: 2, me: false }] },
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
      visible_reactions: 6,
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
vi.mock('@/mastodon/components/emoji/context', () => ({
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
    );
  });
  expect(mocks.post).not.toHaveBeenCalled();
  expect(mocks.put).not.toHaveBeenCalled();
});

it('pins the hovered account preview when the count is clicked', async () => {
  render(<StatusReactions statusId='10' />);
  const counter = screen.getByRole('button', {
    name: 'People who reacted: 😂 (2)',
  });
  const chip = counter.parentElement;
  if (!chip) throw new Error('Expected the counter inside its chip');
  fireEvent.mouseEnter(chip);
  await waitFor(() => {
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
  fireEvent.click(counter);
  fireEvent.mouseLeave(chip, {
    relatedTarget: document.body,
  });
  await new Promise((resolve) => {
    setTimeout(resolve, 250);
  });
  expect(counter.getAttribute('aria-expanded')).toBe('true');
  expect(mocks.get).toHaveBeenCalledTimes(1);
});
