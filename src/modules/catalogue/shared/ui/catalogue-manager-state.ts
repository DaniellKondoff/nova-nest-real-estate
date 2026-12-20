import type { FieldErrors } from "@/modules/catalogue/shared/domain";

type FormState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; id: number };

/** Everything an admin catalogue screen remembers, apart from its own toolbar. */
export interface CatalogueManagerState<Term, Draft> {
  /** Only until the first list arrives. Later reloads keep the screen as it is. */
  loading: boolean;
  items: Term[];
  form: FormState;
  draft: Draft;
  errors: FieldErrors<Draft>;
  /** A create or update is on its way to the server. */
  saving: boolean;
  /** The term the delete dialog asks about; null when the dialog is closed. */
  deleteTarget: Term | null;
  /** The delete is on its way to the server; the dialog stays open meanwhile. */
  deleting: boolean;
}

export type CatalogueManagerAction<Term, Draft> =
  | { type: "loadSucceeded"; items: Term[] }
  | { type: "loadFailed" }
  | { type: "createOpened" }
  | { type: "editOpened"; term: Term }
  | { type: "fieldChanged"; field: keyof Draft; value: Draft[keyof Draft] }
  | { type: "validated"; errors: FieldErrors<Draft> }
  | { type: "formClosed" }
  | { type: "saveStarted" }
  /** Carries the form that was saved, because the admin may have opened another one meanwhile. */
  | { type: "saveSucceeded"; form: FormState }
  | { type: "saveFailed" }
  | { type: "deleteRequested"; term: Term }
  | { type: "deleteStarted" }
  | { type: "deleteSucceeded"; id: number }
  /** The admin cancelled, or the delete failed. */
  | { type: "deleteDismissed" };

/** The rules of one kind of term that the state depends on. */
export interface DraftRules<Term, Draft> {
  emptyDraft: Draft;
  toDraft: (term: Term) => Draft;
  /**
   * Lets a changed field of a new term fill in others, for example the slug from the name.
   * Not called while editing: a stored term changes only where the admin changes it.
   */
  onFieldChange?: (draft: Draft, field: keyof Draft, previous: Draft) => Draft;
}

/** The errors without those of the fields that differ between the two drafts. */
function keepErrorsOfUnchanged<Draft>(errors: FieldErrors<Draft>, before: Draft, after: Draft): FieldErrors<Draft> {
  const fields = Object.keys(errors) as (keyof Draft)[];
  return Object.fromEntries(
    fields.filter((field) => before[field] === after[field]).map((field) => [field, errors[field]])
  ) as FieldErrors<Draft>;
}

export function initialCatalogueManagerState<Term, Draft>(emptyDraft: Draft): CatalogueManagerState<Term, Draft> {
  return {
    loading: true,
    items: [],
    form: { mode: "closed" },
    draft: emptyDraft,
    errors: {},
    saving: false,
    deleteTarget: null,
    deleting: false,
  };
}

export function catalogueManagerReducer<Term extends { id: number }, Draft>(
  rules: DraftRules<Term, Draft>,
  state: CatalogueManagerState<Term, Draft>,
  action: CatalogueManagerAction<Term, Draft>
): CatalogueManagerState<Term, Draft> {
  const closedForm = { form: { mode: "closed" }, draft: rules.emptyDraft, errors: {} } as const;

  switch (action.type) {
    case "loadSucceeded":
      return { ...state, loading: false, items: action.items };
    case "loadFailed":
      return { ...state, loading: false };
    case "createOpened":
      // A create form that is already open keeps what was typed in it.
      return state.form.mode === "create" ? state : { ...state, ...closedForm, form: { mode: "create" } };
    case "editOpened":
      return { ...state, form: { mode: "edit", id: action.term.id }, draft: rules.toDraft(action.term), errors: {} };
    case "fieldChanged": {
      const changed = { ...state.draft, [action.field]: action.value };
      const fillsInOthers = rules.onFieldChange && state.form.mode !== "edit";
      const draft = fillsInOthers ? rules.onFieldChange!(changed, action.field, state.draft) : changed;
      return { ...state, draft, errors: keepErrorsOfUnchanged(state.errors, state.draft, draft) };
    }
    case "validated":
      return { ...state, errors: action.errors };
    case "formClosed":
      return { ...state, ...closedForm };
    case "saveStarted":
      return { ...state, saving: true };
    case "saveSucceeded":
      return { ...state, ...(state.form === action.form && closedForm), saving: false };
    case "saveFailed":
      return { ...state, saving: false };
    case "deleteRequested":
      return { ...state, deleteTarget: action.term };
    case "deleteStarted":
      return { ...state, deleting: true };
    case "deleteSucceeded": {
      const wasEdited = state.form.mode === "edit" && state.form.id === action.id;
      return {
        ...state,
        ...(wasEdited && closedForm),
        items: state.items.filter((term) => term.id !== action.id),
        deleteTarget: null,
        deleting: false,
      };
    }
    case "deleteDismissed":
      return { ...state, deleteTarget: null, deleting: false };
  }
}
