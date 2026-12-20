import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PropertyPhoto } from "@/modules/listings/photos/domain";
import { useGalleryDraft } from "../useGalleryDraft";

const STORED: PropertyPhoto[] = [
  { id: 1, url: "/1.jpg", is_primary: true, sort_order: 0 },
  { id: 2, url: "/2.jpg", is_primary: false, sort_order: 1 },
];
const file = (name: string, type = "image/jpeg") => new File(["x"], name, { type });
const names = (files: readonly File[]) => files.map((added) => added.name);

/** Compression that answers "small-<name>", and only when told to. */
function heldCompression() {
  const waiting: (() => void)[] = [];
  return {
    compress: (original: File) =>
      new Promise<File>((resolve) => waiting.push(() => resolve(file(`small-${original.name}`)))),
    finish: () => act(async () => waiting.splice(0).forEach((done) => done())),
  };
}

describe("useGalleryDraft", () => {
  it("starts with the stored photos, or with none", () => {
    expect(renderHook(() => useGalleryDraft(STORED)).result.current).toMatchObject({
      gallery: { kept: STORED, removedIds: [], added: [] },
      isCompressing: false,
      pickProblem: null,
    });
    expect(renderHook(() => useGalleryDraft()).result.current.gallery.kept).toEqual([]);
  });

  it("makes picked files smaller, and adds them after the earlier ones when that is done", async () => {
    const { compress, finish } = heldCompression();
    const { result } = renderHook(() => useGalleryDraft(undefined, compress));
    act(() => void result.current.pick([file("a.jpg"), file("b.jpg")]));
    expect(result.current).toMatchObject({ isCompressing: true, gallery: { added: [] } });
    await finish();
    expect(result.current.isCompressing).toBe(false);
    act(() => void result.current.pick([file("c.jpg")]));
    await finish();

    expect(names(result.current.gallery.added)).toEqual(["small-a.jpg", "small-b.jpg", "small-c.jpg"]);
  });

  it("refuses files that break a rule, and forgets the problem after a good pick", async () => {
    const { result } = renderHook(() => useGalleryDraft(STORED));
    await act(() => result.current.pick([file("plan.gif", "image/gif")]));
    expect(result.current).toMatchObject({
      pickProblem: "Невалиден тип на файл (jpg, jpeg, png, webp).",
      isCompressing: false,
      gallery: { added: [] },
    });
    await act(() => result.current.pick([file("a.jpg")]));

    expect(result.current.pickProblem).toBeNull();
    expect(names(result.current.gallery.added)).toEqual(["a.jpg"]);
  });

  it("counts stored and new photos together", async () => {
    const { result } = renderHook(() => useGalleryDraft(STORED));
    await act(() => result.current.pick(Array.from({ length: 7 }, (_, index) => file(`${index}.jpg`))));
    await act(() => result.current.pick([file("a.jpg"), file("b.jpg")]));

    expect(result.current.pickProblem).toBe("Можете да добавите само още 1 снимки");
  });

  it("removes a new photo, and the problem with it", async () => {
    const { result } = renderHook(() => useGalleryDraft());
    await act(() => result.current.pick([file("a.jpg"), file("b.jpg")]));
    await act(() => result.current.pick([file("plan.gif", "image/gif")]));
    act(() => result.current.removeNew(0));

    expect(names(result.current.gallery.added)).toEqual(["b.jpg"]);
    expect(result.current.pickProblem).toBeNull();
  });

  it("removes a stored photo, also while files are being made smaller", async () => {
    const { compress, finish } = heldCompression();
    const { result } = renderHook(() => useGalleryDraft(STORED, compress));
    act(() => void result.current.pick([file("a.jpg")]));
    act(() => result.current.removeStored(1));
    await finish();

    expect(result.current.gallery).toMatchObject({ kept: [{ ...STORED[1], is_primary: true }], removedIds: [1] });
    expect(names(result.current.gallery.added)).toEqual(["small-a.jpg"]);
  });

  it("a new photo removed while others are being made smaller stays away", async () => {
    const { compress, finish } = heldCompression();
    const { result } = renderHook(() => useGalleryDraft(undefined, compress));
    act(() => void result.current.pick([file("a.jpg")]));
    await finish();
    act(() => void result.current.pick([file("b.jpg")]));
    act(() => result.current.removeNew(0));
    await finish();

    expect(names(result.current.gallery.added)).toEqual(["small-b.jpg"]);
  });

  it("is ready for new files after compression throws", async () => {
    const { result } = renderHook(() => useGalleryDraft(undefined, () => Promise.reject(new Error("broken"))));
    await act(() => expect(result.current.pick([file("a.jpg")])).rejects.toThrow("broken"));

    expect(result.current).toMatchObject({ isCompressing: false, gallery: { added: [] } });
  });
});
