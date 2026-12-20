"use client";

import { useCallback, useEffect, useReducer } from "react";
import { useAdminToast } from "@/components/admin/AdminToast";
import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { CatalogueError, hasErrors, type FieldErrors } from "@/modules/catalogue/shared/domain";
import {
  catalogueManagerReducer,
  initialCatalogueManagerState,
  type CatalogueManagerAction,
  type CatalogueManagerState,
  type DraftRules,
} from "./catalogue-manager-state";

export interface CatalogueManagerConfig<Term, Draft, CreateBody, UpdateBody> extends DraftRules<Term, Draft> {
  /** Must be the same object on every render: a new gateway reloads the list. */
  gateway: CatalogueGateway<Term, CreateBody, UpdateBody>;
  validate: (draft: Draft) => FieldErrors<Draft>;
  toCreateBody: (draft: Draft) => CreateBody;
  toUpdateBody: (draft: Draft) => UpdateBody;
  /** The change that switches a term between active and inactive. Leave it out when terms have no such switch. */
  toggleActive?: (term: Term) => UpdateBody;
  /** Names the terms in the console, for example "features". */
  logLabel: string;
}

/** Shown for a failure that isn't a CatalogueError, so has no text for the admin. */
export const UNEXPECTED_ERROR_MESSAGE = "Възникна неочаквана грешка. Моля, опитайте отново.";

/**
 * The state and actions behind every catalogue screen. After each change the whole list is loaded again.
 * A failure is shown as a toast and logged in the console; the actions never reject.
 */
export function useCatalogueManager<Term extends { id: number }, Draft, CreateBody, UpdateBody>(
  config: CatalogueManagerConfig<Term, Draft, CreateBody, UpdateBody>
) {
  const { gateway, logLabel } = config;
  const [state, dispatch] = useReducer(
    (current: CatalogueManagerState<Term, Draft>, action: CatalogueManagerAction<Term, Draft>) =>
      catalogueManagerReducer(config, current, action),
    config.emptyDraft,
    initialCatalogueManagerState<Term, Draft>
  );

  const toast = useAdminToast();
  const reportFailure = useCallback(
    (action: string, error: unknown) => {
      console.error(`Error ${action} ${logLabel}:`, error);
      toast.error(error instanceof CatalogueError ? error.message : UNEXPECTED_ERROR_MESSAGE);
    },
    [toast, logLabel]
  );

  const load = useCallback(async () => {
    try {
      dispatch({ type: "loadSucceeded", items: await gateway.list() });
    } catch (error) {
      reportFailure("loading", error);
      dispatch({ type: "loadFailed" });
    }
  }, [gateway, reportFailure]);

  useEffect(() => {
    load();
  }, [load]);

  const { form } = state;

  const submit = async () => {
    const errors = config.validate(state.draft);
    dispatch({ type: "validated", errors });
    if (hasErrors(errors)) return;

    dispatch({ type: "saveStarted" });
    try {
      if (form.mode === "edit") {
        await gateway.update(form.id, config.toUpdateBody(state.draft));
      } else {
        await gateway.create(config.toCreateBody(state.draft));
      }
      dispatch({ type: "saveSucceeded", form });
      await load();
    } catch (error) {
      dispatch({ type: "saveFailed" });
      reportFailure("saving", error);
    }
  };

  const toggleActive = async (term: Term) => {
    if (!config.toggleActive) return;
    try {
      await gateway.update(term.id, config.toggleActive(term));
      await load();
    } catch (error) {
      reportFailure("updating", error);
    }
  };

  /** The dialog stays open until the server has answered. */
  const confirmDelete = async () => {
    const term = state.deleteTarget;
    if (!term) return;
    dispatch({ type: "deleteStarted" });
    try {
      await gateway.remove(term.id);
      dispatch({ type: "deleteSucceeded", id: term.id });
      await load();
    } catch (error) {
      dispatch({ type: "deleteDismissed" });
      reportFailure("deleting", error);
    }
  };

  return {
    ...state,
    /** The stored term behind the edit form, as it was last loaded. */
    editedTerm: form.mode === "edit" ? state.items.find((term) => term.id === form.id) : undefined,
    openCreateForm: () => dispatch({ type: "createOpened" }),
    openEditForm: (term: Term) => dispatch({ type: "editOpened", term }),
    changeField: <Field extends keyof Draft>(field: Field, value: Draft[Field]) =>
      dispatch({ type: "fieldChanged", field, value }),
    submit,
    closeForm: () => dispatch({ type: "formClosed" }),
    toggleActive,
    requestDelete: (term: Term) => dispatch({ type: "deleteRequested", term }),
    cancelDelete: () => dispatch({ type: "deleteDismissed" }),
    confirmDelete,
  };
}
