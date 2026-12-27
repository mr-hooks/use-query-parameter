import { act, renderHook } from '@testing-library/react';
import useQueryParameter from './useQueryParameter';

describe('browser history', () => {
  beforeEach(() => {
    window.history.replaceState({ page: 1 }, '', '/?other=kept#section');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('only adds history entries for changes explicitly requested with push', () => {
    const { result } = renderHook(() => useQueryParameter('tab', 'home'));
    const initialLength = window.history.length;
    const [, setTab] = result.current;

    act(() => setTab('home', { history: 'push' }));
    expect(window.history.length).toBe(initialLength);

    act(() => setTab('about', { history: 'push' }));
    expect(window.history.length).toBe(initialLength + 1);
    expect(window.location.search).toBe('?other=kept&tab=about');
    expect(window.location.hash).toBe('#section');

    act(() => setTab('about', { history: 'push' }));
    act(() => setTab('contact'));
    expect(window.history.length).toBe(initialLength + 1);
    expect(window.location.search).toBe('?other=kept&tab=contact');
    expect(window.history.state).toEqual({ page: 1 });
  });

  it('restores the default and the updated value on Back and Forward', async () => {
    const { result } = renderHook(() => useQueryParameter('page', '1'));
    const initialLength = window.history.length;
    act(() => result.current[1]((page) => String(Number(page) + 1), { history: 'push' }));
    expect(window.history.length).toBe(initialLength + 1);
    expect(result.current[0]).toBe('2');

    const navigate = async (delta: number) => {
      await act(async () => {
        const popped = new Promise((resolve) => {
          window.addEventListener('popstate', resolve, { once: true });
        });
        window.history.go(delta);
        await popped;
      });
    };

    await navigate(-1);
    expect(result.current[0]).toBe('1');
    expect(window.location.search).toBe('?other=kept');
    await navigate(1);
    expect(result.current[0]).toBe('2');
    expect(window.location.search).toBe('?other=kept&page=2');
    expect(window.history.length).toBe(initialLength + 1);
  });

  it('pushes a clean URL when returning to the suppressed default', () => {
    const { result } = renderHook(() => useQueryParameter('tab', 'home'));
    const initialLength = window.history.length;
    act(() => result.current[1]('about'));
    act(() => result.current[1]('home', { history: 'push' }));
    expect(window.history.length).toBe(initialLength + 1);
    expect(window.location.search).toBe('?other=kept');
    expect(result.current[0]).toBe('home');
  });

  it('normalizes an existing default without adding a history entry', () => {
    window.history.replaceState({ page: 1 }, '', '/?other=kept&tab=home#section');
    const initialLength = window.history.length;
    const { result } = renderHook(() => useQueryParameter('tab', 'home'));
    expect(result.current[0]).toBe('home');
    expect(window.location.search).toBe('?other=kept');
    expect(window.history.length).toBe(initialLength);
    expect(window.history.state).toEqual({ page: 1 });
  });

  it('keeps an empty value distinct from a missing parameter during navigation', () => {
    const { result } = renderHook(() => useQueryParameter('q', 'all', 'simple'));
    window.history.replaceState(null, '', '/?q=');
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(result.current[0]).toBe('');
    expect(window.location.search).toBe('?q=');
  });

  it('unsubscribes from popstate on unmount', () => {
    const add = jest.spyOn(window, 'addEventListener');
    const remove = jest.spyOn(window, 'removeEventListener');
    const { unmount } = renderHook(() => useQueryParameter('tab'));
    const subscription = add.mock.calls.find(([event]) => event === 'popstate');
    expect(subscription).toBeDefined();
    unmount();
    expect(remove).toHaveBeenCalledWith('popstate', subscription?.[1]);
  });
});
