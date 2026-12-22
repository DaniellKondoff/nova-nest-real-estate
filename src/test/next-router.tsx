import { act, render } from "@testing-library/react";
// Internal Next paths: useRouter() and useSearchParams() read these contexts. If a Next upgrade moves them, only this
// file changes.
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { useMemo, useSyncExternalStore, type PropsWithChildren, type ReactElement, type ReactNode } from "react";

const pathOf = (href: string) => href.split("?")[0];

/**
 * A router that remembers where the code under test wanted to go. With a `start` address the page is open there:
 * a new address of the same page changes its search params, as in a browser, and only other pages are "visited".
 */
export function createRecordingRouter(start?: string) {
  const visited: string[] = [];
  const history = [start ?? ""];
  const listeners = new Set<() => void>();
  const address = () => history[history.length - 1];
  const changed = () => listeners.forEach((listener) => listener());

  const go = (href: string, replaced: number) => {
    if (start === undefined || pathOf(href) !== pathOf(start)) return void visited.push(href);
    history.splice(history.length - replaced, replaced, href);
    changed();
  };
  const router: AppRouterInstance = {
    back: () => {
      if (history.length > 1) history.pop();
      changed();
    },
    forward: () => {},
    refresh: () => {},
    push: (href) => go(href, 0),
    replace: (href) => go(href, 1),
    prefetch: () => {},
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const Wrapper = ({ children }: PropsWithChildren) => {
    const current = useSyncExternalStore(subscribe, address);
    const params = useMemo(() => new URLSearchParams(current.split("?")[1]), [current]);
    return (
      <AppRouterContext.Provider value={router}>
        <SearchParamsContext.Provider value={params}>{children}</SearchParamsContext.Provider>
      </AppRouterContext.Provider>
    );
  };
  /** Presses the browser's back button. */
  const goBack = () => act(() => router.back());
  return { Wrapper, visited, address, goBack };
}

/**
 * Renders a component that uses useRouter(). `visited` lists the addresses it navigated to, oldest first.
 * See createRecordingRouter() for `start`.
 */
export function renderWithRouter(
  ui: ReactElement,
  { wrapper: Outer, start }: { wrapper?: (props: { children: ReactNode }) => ReactNode; start?: string } = {}
) {
  const { Wrapper, ...router } = createRecordingRouter(start);
  const wrapper = ({ children }: PropsWithChildren) => <Wrapper>{Outer ? <Outer>{children}</Outer> : children}</Wrapper>;
  return { ...render(ui, { wrapper }), ...router };
}
