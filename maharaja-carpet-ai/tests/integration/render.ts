import type { ReactNode } from "react";
import { prerender } from "react-dom/static.edge";

/** Renders a page to HTML, waiting for async parts, and fails on any error while rendering. */
export async function renderPage(node: unknown) {
  const errors: unknown[] = [];
  const { prelude } = await prerender(node as ReactNode, { onError: (e) => void errors.push(e) });
  const html = await new Response(prelude).text();
  if (errors.length) throw errors[0];
  return html;
}
