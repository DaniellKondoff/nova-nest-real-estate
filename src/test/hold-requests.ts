import { http } from "msw";
import { server } from "./msw-server";

/**
 * Keeps matching requests waiting, like a slow connection, until the returned function is called.
 * Call it after installing a fake backend: the request then goes on to that backend.
 * With `once` only the first matching request waits, and later ones overtake it.
 */
export function holdRequests(method: "get" | "post" | "put" | "delete", url: string, { once = false } = {}) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  server.use(
    http[method](
      url,
      async () => {
        await held;
      },
      { once }
    )
  );
  return () => release();
}
