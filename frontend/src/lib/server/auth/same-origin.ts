import "server-only";
import { headers } from "next/headers";
import { isSameOriginRequest } from "./origin-policy.ts";

export { isSameOriginRequest } from "./origin-policy.ts";

export async function assertSameOriginRequest(): Promise<void> {
  const requestHeaders = await headers();
  if (!isSameOriginRequest(requestHeaders.get("origin"), requestHeaders.get("host"))) {
    throw new Error("This request could not be verified. Refresh the page and try again.");
  }
}
