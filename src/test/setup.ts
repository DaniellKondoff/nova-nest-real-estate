import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { server } from "./msw-server";

// Components call fetch("/api/..."): resolve relative URLs against the jsdom page,
// as a browser would, so MSW can match them.
const nativeFetch = globalThis.fetch;
globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) =>
  nativeFetch(typeof input === "string" ? new URL(input, window.location.href) : input, init);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

// Components log swallowed errors with console.error; keep test output readable.
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
