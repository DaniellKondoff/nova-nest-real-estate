// @vitest-environment node
import { describe, expect, it } from "vitest";
import { bulkRemovalResponse, parseBulkIds } from "../removal-bodies";

describe("parseBulkIds", () => {
  it("reads numbers, also written as text", () => {
    expect(parseBulkIds({ propertyIds: [1, "2", 30] })).toEqual([1, 2, 30]);
  });

  it.each([{}, { propertyIds: [] }, { propertyIds: "1" }])("asks for ids when there are none (%j)", (body) => {
    expect(() => parseBulkIds(body)).toThrow(
      expect.objectContaining({ kind: "validation", message: "Моля предоставете ID на имоти за изтриване" })
    );
  });

  it.each(["abc", "3abc", "a3", null, 0, -1, 1.5, [2]])("refuses the request when one is no id (%j)", (id) => {
    expect(() => parseBulkIds({ propertyIds: [1, id] })).toThrow(
      expect.objectContaining({ kind: "validation", message: "Невалидни ID на имоти" })
    );
  });
});

describe("bulkRemovalResponse", () => {
  it.each([
    [{ deleted: 3, notFound: 0, failed: 0 }, 200, { success: true, message: "Успешно изтрити 3 имота" }],
    [{ deleted: 2, notFound: 0, failed: 1 }, 200, { success: true, message: "Изтрити 2 от 3 имота" }],
    [{ deleted: 2, notFound: 3, failed: 1 }, 200, { success: true, message: "Изтрити 2 от 6 имота (3 вече не съществуват)" }],
    [{ deleted: 0, notFound: 1, failed: 2 }, 500, { error: "Грешка при изтриване на имотите" }],
    [{ deleted: 0, notFound: 2, failed: 0 }, 404, { error: "Имотите не са намерени" }],
  ])("answers %j with %i", async (result, status, body) => {
    const response = bulkRemovalResponse(result);
    const { deleted, ...rest } = result;

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ ...rest, ...(deleted && { deleted }), ...body });
  });
});
