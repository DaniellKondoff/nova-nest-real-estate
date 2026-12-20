/**
 * Smoke test for the "Настройки" admin page: each tab shows its own screen, fed by its own API.
 * What the screens do is covered by their characterisation suites in src/components/admin/__tests__.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import SettingsPage from "@/app/admin/settings/page";
import { AdminToastProvider } from "@/components/admin/AdminToast";
import { category, installCategoriesBackend } from "@/test/fakes/categories-backend";
import { feature, installFeaturesBackend } from "@/test/fakes/features-backend";
import { installNeighborhoodsBackend, neighborhood } from "@/test/fakes/neighborhoods-backend";

const CATEGORIES = { tab: "Категории", title: "Категории имоти", term: "Апартаменти" };
const NEIGHBORHOODS = { tab: "Квартали", title: "Квартали Стара Загора", term: "Лозенец" };
const FEATURES = { tab: "Характеристики", title: "Характеристики на имоти", term: "Паркинг" };
const SCREENS = [CATEGORIES, NEIGHBORHOODS, FEATURES];

function renderPage() {
  installCategoriesBackend([category({ id: 1, name_bg: CATEGORIES.term, slug: "apartments" })]);
  installNeighborhoodsBackend([neighborhood({ id: 1, name_bg: NEIGHBORHOODS.term, slug: "lozenets" })]);
  installFeaturesBackend([feature({ id: 1, name_bg: FEATURES.term })]);
  render(<SettingsPage />, { wrapper: AdminToastProvider });
  return userEvent.setup({ delay: null });
}

/** Waits for the screen's list, then checks that its title is the only screen title on the page. */
async function expectOnlyScreen({ title, term }: (typeof SCREENS)[number]) {
  expect(await screen.findByRole("button", { name: `Редактирай ${term}` })).toBeInTheDocument();
  expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([title]);
}

describe("Настройки page", () => {
  it("opens on the Категории tab", async () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "Настройки" })).toBeInTheDocument();
    await expectOnlyScreen(CATEGORIES);
  });

  it.each([NEIGHBORHOODS, FEATURES])("shows only the $tab screen after a click on its tab", async (target) => {
    const user = renderPage();
    await expectOnlyScreen(CATEGORIES);

    await user.click(screen.getByRole("button", { name: target.tab }));

    await expectOnlyScreen(target);
  });

  it("goes back to the Категории screen from another tab", async () => {
    const user = renderPage();
    await user.click(screen.getByRole("button", { name: FEATURES.tab }));
    await expectOnlyScreen(FEATURES);

    await user.click(screen.getByRole("button", { name: CATEGORIES.tab }));

    await expectOnlyScreen(CATEGORIES);
  });
});
