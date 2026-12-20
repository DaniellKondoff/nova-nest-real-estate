// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  catalogueManagerReducer,
  initialCatalogueManagerState,
  type CatalogueManagerAction,
  type CatalogueManagerState,
  type DraftRules,
} from "../catalogue-manager-state";

type Term = { id: number; name: string };
type Draft = { name: string; slug: string };
type State = CatalogueManagerState<Term, Draft>;

const PARKING: Term = { id: 1, name: "Паркинг" };
const ELEVATOR: Term = { id: 2, name: "Асансьор" };
const EMPTY: Draft = { name: "", slug: "" };

const rules: DraftRules<Term, Draft> = {
  emptyDraft: EMPTY,
  toDraft: (term) => ({ name: term.name, slug: `slug-${term.id}` }),
};

const state = (overrides: Partial<State> = {}): State => ({
  ...initialCatalogueManagerState<Term, Draft>(EMPTY),
  loading: false,
  items: [PARKING],
  ...overrides,
});

const reduce = (from: State, action: CatalogueManagerAction<Term, Draft>, withRules = rules) =>
  catalogueManagerReducer(withRules, from, action);

describe("catalogue manager state – list", () => {
  it("starts loading, with an empty list, a closed form and a closed dialog", () => {
    expect(initialCatalogueManagerState(EMPTY)).toEqual({
      loading: true,
      items: [],
      form: { mode: "closed" },
      draft: EMPTY,
      errors: {},
      deleteTarget: null,
    });
  });

  it("keeps the old items while loading again", () => {
    expect(reduce(state(), { type: "loadStarted" })).toEqual(state({ loading: true }));
  });

  it("replaces the items when loading succeeds", () => {
    expect(reduce(state({ loading: true }), { type: "loadSucceeded", items: [ELEVATOR] })).toEqual(
      state({ items: [ELEVATOR] })
    );
  });

  it("keeps the old items when loading fails", () => {
    expect(reduce(state({ loading: true }), { type: "loadFailed" })).toEqual(state());
  });
});

describe("catalogue manager state – form", () => {
  it("opens an empty create form", () => {
    expect(reduce(state(), { type: "createOpened" })).toEqual(state({ form: { mode: "create" } }));
  });

  it("quirk: opening the create form while editing changes nothing", () => {
    const editing = state({ form: { mode: "edit", id: 1 }, draft: { name: "Паркинг", slug: "parking" } });

    expect(reduce(editing, { type: "createOpened" })).toEqual(editing);
  });

  it("opens the edit form with the term's values", () => {
    expect(reduce(state(), { type: "editOpened", term: ELEVATOR })).toEqual(
      state({ form: { mode: "edit", id: 2 }, draft: { name: "Асансьор", slug: "slug-2" } })
    );
  });

  it("quirk: opening a term for editing keeps the errors of the form that was open", () => {
    const invalid = state({ form: { mode: "create" }, errors: { name: "Задължително" } });

    expect(reduce(invalid, { type: "editOpened", term: PARKING }).errors).toEqual({ name: "Задължително" });
  });

  it("changes one field and clears only that field's error", () => {
    const invalid = state({ draft: { name: "", slug: "x" }, errors: { name: "Задължително", slug: "Невалиден" } });

    expect(reduce(invalid, { type: "fieldChanged", field: "name", value: "Гараж" })).toEqual(
      state({ draft: { name: "Гараж", slug: "x" }, errors: { slug: "Невалиден" } })
    );
  });

  const withSlug: DraftRules<Term, Draft> = {
    ...rules,
    onFieldChange: (draft, field) => (field === "name" ? { ...draft, slug: draft.name.toLowerCase() } : draft),
  };

  it("tells the rule what the draft was before the change", () => {
    const withPrevious: DraftRules<Term, Draft> = {
      ...rules,
      onFieldChange: (draft, _field, previous) => ({ ...draft, slug: `${previous.name}>${draft.name}` }),
    };

    expect(
      reduce(state({ draft: { name: "a", slug: "" } }), { type: "fieldChanged", field: "name", value: "b" }, withPrevious)
        .draft
    ).toEqual({ name: "b", slug: "a>b" });
  });

  it("clears the error of a field that was filled in", () => {
    const invalid = state({ form: { mode: "create" }, errors: { name: "Задължително", slug: "Задължително" } });

    expect(reduce(invalid, { type: "fieldChanged", field: "name", value: "Garage" }, withSlug).errors).toEqual({});
  });

  it("fills in nothing while editing a stored term", () => {
    const editing = state({ form: { mode: "edit", id: 1 }, draft: { name: "Garage", slug: "garage" } });

    expect(reduce(editing, { type: "fieldChanged", field: "name", value: "Cellar" }, withSlug).draft).toEqual({
      name: "Cellar",
      slug: "garage",
    });
  });

  it("lets a changed field of a new term fill in another one", () => {
    expect(reduce(state(), { type: "fieldChanged", field: "name", value: "Garage" }, withSlug).draft).toEqual({
      name: "Garage",
      slug: "garage",
    });
    expect(reduce(state(), { type: "fieldChanged", field: "slug", value: "Mine" }, withSlug).draft).toEqual({
      name: "",
      slug: "Mine",
    });
  });

  it("replaces all errors after validation", () => {
    expect(reduce(state({ errors: { name: "Стара" } }), { type: "validated", errors: { slug: "Нова" } })).toEqual(
      state({ errors: { slug: "Нова" } })
    );
  });

  it("closes the form, empties it and forgets its errors", () => {
    const open = state({ form: { mode: "edit", id: 1 }, draft: { name: "x", slug: "y" }, errors: { name: "!" } });

    expect(reduce(open, { type: "formClosed" })).toEqual(state());
  });
});

describe("catalogue manager state – delete dialog", () => {
  it("asks about a term", () => {
    expect(reduce(state(), { type: "deleteRequested", term: PARKING })).toEqual(state({ deleteTarget: PARKING }));
  });

  it("closes without touching the list", () => {
    expect(reduce(state({ deleteTarget: PARKING }), { type: "deleteDismissed" })).toEqual(state());
  });
});
