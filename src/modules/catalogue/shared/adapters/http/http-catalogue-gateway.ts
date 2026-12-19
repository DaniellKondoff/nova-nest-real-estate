import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { CatalogueError, type CatalogueErrorKind } from "@/modules/catalogue/shared/domain";

export interface HttpCatalogueGatewayConfig {
  /** For example "/api/admin/features". */
  basePath: string;
  /** The key that holds the list in the GET response, for example "features". */
  listKey: string;
}

/** Used when the server sent no error text of its own. */
export const UNAVAILABLE_MESSAGE = "Сървърът не отговори правилно. Моля, опитайте отново.";

/**
 * The routes answer 400 both for invalid data and for a term in use; only DELETE can mean the latter.
 * A taken slug is also a plain 400, so it arrives as "validation" with the server's text.
 */
function errorKind(method: string, status: number): CatalogueErrorKind {
  if (status === 404) return "not-found";
  if (status === 400) return method === "DELETE" ? "in-use" : "validation";
  return "unavailable";
}

async function serverErrorText(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  return body?.error || UNAVAILABLE_MESSAGE;
}

async function send(method: string, url: string, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      ...(body !== undefined && {
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    });
  } catch (cause) {
    throw new CatalogueError("unavailable", UNAVAILABLE_MESSAGE, { cause });
  }
  if (!response.ok) {
    throw new CatalogueError(errorKind(method, response.status), await serverErrorText(response));
  }
  return response;
}

export function createHttpCatalogueGateway<Term, CreateBody, UpdateBody>({
  basePath,
  listKey,
}: HttpCatalogueGatewayConfig): CatalogueGateway<Term, CreateBody, UpdateBody> {
  return {
    async list() {
      const response = await send("GET", basePath);
      try {
        const data = await response.json();
        return data[listKey] || [];
      } catch (cause) {
        throw new CatalogueError("unavailable", UNAVAILABLE_MESSAGE, { cause });
      }
    },
    async create(body) {
      await send("POST", basePath, body);
    },
    async update(id, body) {
      await send("PUT", `${basePath}/${id}`, body);
    },
    async remove(id) {
      await send("DELETE", `${basePath}/${id}`);
    },
  };
}
