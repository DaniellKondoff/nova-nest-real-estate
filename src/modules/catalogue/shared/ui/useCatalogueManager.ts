"use client";

import { useCallback, useEffect, useReducer } from "react";
import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { hasErrors, type FieldErrors } from "@/modules/catalogue/shared/domain";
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

/**
 * The state and actions behind every catalogue screen. After each change the whole list is loaded again.
 * Failures only go to the console, as today; the actions never reject.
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

  const load = useCallback(async () => {
    dispatch({ type: "loadStarted" });
    try {
      dispatch({ type: "loadSucceeded", items: await gateway.list() });
    } catch (error) {
      console.error(`Error loading ${logLabel}:`, error);
      dispatch({ type: "loadFailed" });
    }
  }, [gateway, logLabel]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async () => {
    const errors = config.validate(state.draft);
    dispatch({ type: "validated", errors });
    if (hasErrors(errors)) return;

    try {
      if (state.form.mode === "edit") {
        await gateway.update(state.form.id, config.toUpdateBody(state.draft));
      } else {
        await gateway.create(config.toCreateBody(state.draft));
      }
      await load();
      dispatch({ type: "formClosed" });
    } catch (error) {
      console.error(`Error saving ${logLabel}:`, error);
    }
  };

  const toggleActive = async (term: Term) => {
    if (!config.toggleActive) return;
    try {
      await gateway.update(term.id, config.toggleActive(term));
      await load();
    } catch (error) {
      console.error(`Error updating ${logLabel}:`, error);
    }
  };

  /** Closes the dialog first, then deletes. */
  const confirmDelete = async () => {
    const term = state.deleteTarget;
    if (!term) return;
    dispatch({ type: "deleteDismissed" });
    try {
      await gateway.remove(term.id);
      await load();
    } catch (error) {
      console.error(`Error deleting ${logLabel}:`, error);
    }
  };

  return {
    ...state,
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
