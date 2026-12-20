import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CATEGORIES, property } from "@/test/fakes/properties-backend";
import { usePropertyForm } from "../usePropertyForm";

const APARTMENT = 1;
const PLOT = 2;
const LAYOUT = ["rooms", "bedrooms", "bathrooms", "floor", "total_floors", "year_built"] as const;

function openForm(stored?: Parameters<typeof usePropertyForm>[0]["stored"]) {
  const { result } = renderHook(() => {
    const state = usePropertyForm({ stored, categories: CATEGORIES, currentYear: 2031 });
    // Reading the errors subscribes to them, as the form's fields do.
    return { ...state, invalid: Object.keys(state.form.formState.errors) };
  });
  return {
    result,
    set: (values: Record<string, unknown>) =>
      act(async () => {
        for (const [name, value] of Object.entries(values)) {
          result.current.form.setValue(name as "rooms", value as number, { shouldValidate: name !== "category_id" });
        }
      }),
  };
}

describe("usePropertyForm", () => {
  it("starts empty, or with the stored property", () => {
    expect(openForm().result.current.form.getValues()).toEqual({ operation_type: "sale", status: "available", features: [] });

    const stored = { property: property({ id: 7, title_bg: "Къща", rooms: 3 }), featureIds: [12] };
    expect(openForm(stored).result.current.form.getValues()).toMatchObject({ title_bg: "Къща", rooms: 3, features: [12] });
  });

  it("knows when the chosen category is a plot", async () => {
    const { result, set } = openForm();
    expect(result.current.isPlot).toBe(false);
    await set({ category_id: PLOT });
    expect(result.current.isPlot).toBe(true);
    await set({ category_id: APARTMENT });

    expect(result.current.isPlot).toBe(false);
  });

  it("checks a field as it changes", async () => {
    const { result, set } = openForm();
    await set({ rooms: 2.5 });
    expect(result.current.invalid).toEqual(["rooms"]);
    await set({ rooms: 2 });

    expect(result.current.invalid).toEqual([]);
  });

  it("a plot drops the messages of the layout fields, but no others; another category checks them again", async () => {
    const { result, set } = openForm();
    await set({ category_id: APARTMENT });
    await set({ ...Object.fromEntries(LAYOUT.map((name) => [name, 2.5])), area_sqm: -1 });
    expect(result.current.invalid.sort()).toEqual(["area_sqm", ...LAYOUT].sort());
    await set({ category_id: PLOT });
    expect(result.current.invalid).toEqual(["area_sqm"]);
    await set({ category_id: APARTMENT });

    await waitFor(() => expect(result.current.invalid.sort()).toEqual(["area_sqm", ...LAYOUT].sort()));
  });

  it("accepts buildings up to the current year", async () => {
    const { result, set } = openForm();
    expect(result.current.layout.at(-1)).toMatchObject({ name: "year_built", max: 2031 });
    await set({ year_built: 2031 });
    expect(result.current.invalid).toEqual([]);
    await set({ year_built: 2032 });

    expect(result.current.invalid).toEqual(["year_built"]);
  });

  it("shows the server's messages at their fields", () => {
    const { result } = openForm();
    act(() => result.current.showErrors({ floor: "Няма такъв етаж" }));

    expect(result.current.form.getFieldState("floor").error?.message).toBe("Няма такъв етаж");
  });

  it("checks nothing before a category is chosen", async () => {
    const { result } = openForm();
    await act(async () => result.current.form.setValue("rooms", 2.5));

    expect(result.current.invalid).toEqual([]);
  });
});
