import { revalidatePublicPages } from "@/lib/revalidate";
import type { PublicPages } from "@/modules/listings/shared/application/ports.server";

export const nextPublicPages: PublicPages = { revalidate: revalidatePublicPages };
