import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { server } from "@/test/msw-server";
import { createHttpCatalogueGateway, UNAVAILABLE_MESSAGE } from "..";

/** Error handling that the shared gateway contract can't cover, because it only exists over HTTP. */

const gateway = createHttpCatalogueGateway<{ id: number }, object, object>({
  basePath: "/api/admin/things",
  listKey: "things",
});

const answerAll = (answer: () => Response) => server.use(http.all("*/api/admin/things", answer));

describe("createHttpCatalogueGateway", () => {
  it("passes on the server's own error text", async () => {
    answerAll(() => HttpResponse.json({ error: "Невалидни данни" }, { status: 400 }));

    await expect(gateway.create({})).rejects.toMatchObject({ kind: "validation", message: "Невалидни данни" });
  });

  it.each([401, 403, 500])("treats status %i as unavailable", async (status) => {
    answerAll(() => HttpResponse.json({ error: "Грешка" }, { status }));

    await expect(gateway.list()).rejects.toMatchObject({ kind: "unavailable", message: "Грешка" });
  });

  it.each([
    ["is not JSON", () => new HttpResponse("<html>", { status: 502 })],
    ["has no error text", () => HttpResponse.json({}, { status: 500 })],
    ["is null", () => HttpResponse.json(null, { status: 500 })],
  ])("uses a general message when the error body %s", async (_label, answer) => {
    answerAll(answer);

    await expect(gateway.list()).rejects.toMatchObject({
      kind: "unavailable",
      message: "Сървърът не отговори правилно. Моля, опитайте отново.",
    });
  });

  it("is unavailable when the server can't be reached, and keeps the cause", async () => {
    answerAll(() => HttpResponse.error());

    await expect(gateway.create({})).rejects.toMatchObject({
      kind: "unavailable",
      message: UNAVAILABLE_MESSAGE,
      cause: expect.any(TypeError),
    });
  });

  it("is unavailable when the list is not JSON, and keeps the cause", async () => {
    answerAll(() => new HttpResponse("<html>"));

    await expect(gateway.list()).rejects.toMatchObject({
      kind: "unavailable",
      message: UNAVAILABLE_MESSAGE,
      cause: expect.any(SyntaxError),
    });
  });

  it("lists nothing when the response has no list", async () => {
    answerAll(() => HttpResponse.json({}));

    expect(await gateway.list()).toEqual([]);
  });

  it("sends changes as JSON", async () => {
    server.use(
      http.post("*/api/admin/things", ({ request }) =>
        request.headers.get("Content-Type") === "application/json"
          ? HttpResponse.json({}, { status: 201 })
          : HttpResponse.json({ error: "Не е JSON" }, { status: 400 })
      )
    );

    await expect(gateway.create({ name: "Гараж" })).resolves.toBeUndefined();
  });
});
