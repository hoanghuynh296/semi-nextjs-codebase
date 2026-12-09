"use client";

import { Page } from "../../../../../src/Page";

// #343: a visible Page keeps owning the shell container (padding 0, max-width none).
export default function VisiblePage() {
  return <Page title="Visible page">Visible</Page>;
}
