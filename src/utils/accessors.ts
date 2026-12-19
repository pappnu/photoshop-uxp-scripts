import { app } from "photoshop";
import { Document } from "photoshop/dom/Document";
import type { Layer } from "photoshop/dom/Layer";

export function setActiveLayers(doc: Document, layers: Layer[]): void {
  if (!Reflect.set(doc, "activeLayers", layers)) {
    throw new Error("Failed to set active layers.");
  }
}

export function getActiveDoc(): Document {
  const doc = app.activeDocument;
  if (!doc) {
    throw new Error("Failed to get active document.");
  }
  return doc;
}
