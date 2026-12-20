import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createInMemoryPhotoGateway, createInMemoryPhotoStorage } from "@/modules/listings/photos/adapters/in-memory";
import { addPhotoFiles, openGallery } from "@/modules/listings/photos/domain";
import { createInMemoryPropertyGateway } from "@/modules/listings/property/adapters/in-memory";
import type { PropertyDraft } from "@/modules/listings/property/domain";
import { createRecordingRouter } from "@/test/next-router";
import { usePropertySubmit } from "../usePropertySubmit";

const DRAFT = { title_bg: "Къща", category_id: 4 } as PropertyDraft;
const EMPTY = openGallery<File>();
const WITH_PHOTO = addPhotoFiles(EMPTY, [new File(["x"], "a.jpg", { type: "image/jpeg" })]);

function setUp() {
  const properties = createInMemoryPropertyGateway();
  const { Wrapper, visited } = createRecordingRouter();
  const ports = {
    properties: properties.gateway,
    photos: createInMemoryPhotoGateway().gateway,
    storage: createInMemoryPhotoStorage().storage,
  };
  const { result } = renderHook(() => usePropertySubmit(ports), { wrapper: Wrapper });
  return { result, visited, properties, submit: (gallery: typeof EMPTY) => act(() => result.current.submit({ draft: DRAFT, gallery })) };
}

describe("usePropertySubmit", () => {
  it("is idle at first", () => {
    expect(setUp().result.current).toMatchObject({ isSubmitting: false, submitError: null, photoError: null });
  });

  it("saves, goes to the list, and stays busy", async () => {
    const { result, visited, properties, submit } = setUp();
    await submit(WITH_PHOTO);

    expect(properties.count()).toBe(1);
    expect(visited).toEqual(["/admin/properties/"]);
    expect(result.current).toMatchObject({ isSubmitting: true, submitError: null, photoError: null });
  });

  it("is busy while it saves", async () => {
    const { result } = setUp();
    let saving!: Promise<unknown>;
    act(() => void (saving = result.current.submit({ draft: DRAFT, gallery: WITH_PHOTO })));

    expect(result.current.isSubmitting).toBe(true);
    await act(() => saving);
  });

  it("shows why a save failed, and forgets it at the next try", async () => {
    const { result, visited, properties, submit } = setUp();
    properties.failNext("Няма база");
    await submit(WITH_PHOTO);
    expect(result.current).toMatchObject({ isSubmitting: false, submitError: "Няма база", photoError: null });
    expect(visited).toEqual([]);
    await submit(WITH_PHOTO);

    expect(result.current.submitError).toBeNull();
    expect(visited).toHaveLength(1);
  });

  it("answers what the server found wrong with the fields", async () => {
    const { result } = setUp();
    const answers: object[] = [];
    const send = (category_id: number) =>
      act(async () => void answers.push(await result.current.submit({ draft: { ...DRAFT, category_id }, gallery: WITH_PHOTO })));
    await send(NaN);
    await send(4);

    expect(answers).toEqual([{ category_id: "Изберете тип имот" }, {}]);
  });

  it("shows a missing photo apart, next to the message of an earlier try, and forgets it at the next try", async () => {
    const { result, properties, submit } = setUp();
    properties.failNext("Няма база");
    await submit(WITH_PHOTO);
    await submit(EMPTY);
    expect(result.current).toMatchObject({
      isSubmitting: false,
      submitError: "Няма база",
      photoError: "Моля, добавете поне една снимка",
    });
    await submit(WITH_PHOTO);

    expect(result.current).toMatchObject({ submitError: null, photoError: null });
  });
});
