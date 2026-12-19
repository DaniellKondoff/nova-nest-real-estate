import type { FieldErrors } from "@/modules/catalogue/shared/domain";

export type FormState = { mode: "closed" } | { mode: "create" } | { mode: "edit"; id: number };

/** Everything an admin catalogue screen remembers, apart from its own toolbar. */
export interface CatalogueManagerState<Term, Draft> {
  loading: boolean;
  items: Term[];
  form: FormState;
  draft: Draft;
  errors: FieldErrors<Draft>;
  /** The term the delete dialog asks about; null when the dialog is closed. */
  deleteTarget: Term | null;
}

export type CatalogueManagerAction<Term, Draft> =
  | { type: "loadStarted" }
  | { type: "loadSucceeded"; items: Term[] }
  | { type: "loadFailed" }
  | { type: "createOpened" }
  | { type: "editOpened"; term: Term }
  | { type: "fieldChanged"; field: keyof Draft; value: Draft[keyof Draft] }
  | { type: "validated"; errors: FieldErrors<Draft> }
  | { type: "formClosed" }
  | { type: "deleteRequested"; term: Term }
  | { type: "deleteDismissed" };

/** The rules of one kind of term that the state depends on. */
export interface DraftRules<Term, Draft> {
  emptyDraft: Draft;
  toDraft: (term: Term) => Draft;
  /** Lets a changed field fill in others, for example the slug from the name. */
  onFieldChange?: (draft: Draft, field: keyof Draft) => Draft;
}

export function initialCatalogueManagerState<Term, Draft>(emptyDraft: Draft): CatalogueManagerState<Term, Draft> {
  return { loading: true, items: [], form: { mode: "closed" }, draft: emptyDraft, errors: {}, deleteTarget: null };
}

export function catalogueManagerReducer<Term extends { id: number }, Draft>(
  rules: DraftRules<Term, Draft>,
  state: CatalogueManagerState<Term, Draft>,
  action: CatalogueManagerAction<Term, Draft>
): CatalogueManagerState<Term, Draft> {
  switch (action.type) {
    case "loadStarted":
      return { ...state, loading: true };
    case "loadSucceeded":
      return { ...state, loading: false, items: action.items };
    case "loadFailed":
      return { ...state, loading: false };
    case "createOpened":
      // Today's behaviour: an open form stays as it is, also when it is editing a term.
      return state.form.mode === "closed" ? { ...state, form: { mode: "create" } } : state;
    case "editOpened":
      // Today's behaviour: errors of a form that was already open stay visible.
      return { ...state, form: { mode: "edit", id: action.term.id }, draft: rules.toDraft(action.term) };
    case "fieldChanged": {
      const changed = { ...state.draft, [action.field]: action.value };
      return {
        ...state,
        draft: rules.onFieldChange ? rules.onFieldChange(changed, action.field) : changed,
        errors: { ...state.errors, [action.field]: undefined },
      };
    }
    case "validated":
      return { ...state, errors: action.errors };
    case "formClosed":
      return { ...state, form: { mode: "closed" }, draft: rules.emptyDraft, errors: {} };
    case "deleteRequested":
      return { ...state, deleteTarget: action.term };
    case "deleteDismissed":
      return { ...state, deleteTarget: null };
  }
}
