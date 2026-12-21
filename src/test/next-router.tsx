import { render } from "@testing-library/react";
// An internal Next path: useRouter() reads this context. If a Next upgrade moves it, only this file changes.
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import type { PropsWithChildren, ReactElement, ReactNode } from "react";

/** A router that goes nowhere and remembers where the code under test wanted to go. */
export function createRecordingRouter() {
  const visited: string[] = [];
  const router: AppRouterInstance = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: (href) => void visited.push(href),
    replace: (href) => void visited.push(href),
    prefetch: () => {},
  };
  const Wrapper = ({ children }: PropsWithChildren) => (
    <AppRouterContext.Provider value={router}>{children}</AppRouterContext.Provider>
  );
  return { Wrapper, visited };
}

/** Renders a component that uses useRouter(). `visited` lists the addresses it navigated to, oldest first. */
export function renderWithRouter(
  ui: ReactElement,
  { wrapper: Outer }: { wrapper?: (props: { children: ReactNode }) => ReactNode } = {}
) {
  const { Wrapper, visited } = createRecordingRouter();
  const wrapper = ({ children }: PropsWithChildren) => <Wrapper>{Outer ? <Outer>{children}</Outer> : children}</Wrapper>;
  return { ...render(ui, { wrapper }), visited };
}
