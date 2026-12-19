import { action, app, constants, core } from "photoshop";
import { type Document } from "photoshop/dom/Document";
import { type Layer } from "photoshop/dom/Layer";

function setActiveLayers(doc: Document, layers: Layer[]): void {
  if (!Reflect.set(doc, "activeLayers", layers)) {
    throw new Error("Failed to set active layers.");
  }
}

async function buildDropShadowLayer() {
  const doc = app.activeDocument;
  if (!doc) {
    throw new Error("No document is active.");
  }
  const selectedLayers = doc.activeLayers;

  if (selectedLayers.length !== 1) {
    throw new Error("Select exactly one layer or layer set.");
  }
  if (!doc.selection.bounds) {
    throw new Error("Select an area before running this script.");
  }

  const sourceLayer = selectedLayers[0];
  let shadowLayer: Layer | null = null;
  let duplicate: Layer | null = null;

  shadowLayer = await doc.createLayer(constants.LayerKind.NORMAL, {
    name: "Backup - Shadow",
  });
  if (!shadowLayer) throw new Error("Failed to create the shadow layer.");

  // Move twice in order to work around a Photoshop bug where
  // PLACEBEFORE can place the layer inside a layer set instead of before it.
  shadowLayer.move(sourceLayer, constants.ElementPlacement.PLACEAFTER);
  shadowLayer.move(sourceLayer, constants.ElementPlacement.PLACEBEFORE);
  setActiveLayers(doc, [shadowLayer]);
  await action.batchPlay(
    [
      {
        _obj: "fill",
        using: { _enum: "fillContents", _value: "black" },
        opacity: { _unit: "percentUnit", _value: 100 },
        mode: { _enum: "blendMode", _value: "normal" },
      },
    ],
    {},
  );

  duplicate = await sourceLayer.duplicate();
  if (!duplicate) throw new Error("Failed to duplicate the selected layer.");
  duplicate.allLocked = false;
  duplicate.move(sourceLayer, constants.ElementPlacement.PLACEBEFORE);

  if (duplicate.kind === constants.LayerKind.GROUP) {
    duplicate = await duplicate.merge();
  }
  await duplicate.rasterize(constants.RasterizeType.ENTIRELAYER);

  await doc.selection.load(duplicate);
  if (!doc.selection.bounds) {
    throw new Error("The selected layer has no pixels to use for a mask.");
  }

  setActiveLayers(doc, [shadowLayer]);
  await action.batchPlay(
    [
      {
        _obj: "make",
        new: { _class: "channel" },
        at: {
          _ref: "channel",
          _enum: "channel",
          _value: "mask",
        },
        using: { _enum: "userMaskEnabled", _value: "revealSelection" },
      },
    ],
    {},
  );
  // Convert "grey" mask pixels to black
  await action.batchPlay(
    [
      {
        _obj: "select",
        _target: [{ _enum: "channel", _ref: "channel", _value: "mask" }],
        makeVisible: false,
      },
      { _obj: "thresholdClassEvent", level: 1 },
      {
        _obj: "select",
        _target: [{ _enum: "channel", _ref: "channel", _value: "RGB" }],
        makeVisible: false,
      },
    ],
    {},
  );

  // Add drop shadow
  await action.batchPlay(
    [
      {
        _obj: "set",
        _target: [
          { _ref: "property", _property: "layerEffects" },
          { _ref: "layer", _enum: "ordinal", _value: "targetEnum" },
        ],
        to: {
          _obj: "layerEffects",
          scale: { _unit: "percentUnit", _value: 100 },
          dropShadow: {
            _obj: "dropShadow",
            enabled: true,
            present: true,
            //showInDialog: true,
            //mode: { _enum: "blendMode", _value: "multiply" },
            //color: { _obj: "RGBColor", red: 0, green: 0, blue: 0 },
            //opacity: { _unit: "percentUnit", _value: 75 },
            //useGlobalAngle: true,
            //localLightingAngle: { _unit: "angleUnit", _value: 120 },
            //distance: { _unit: "pixelsUnit", _value: 5 },
            //chokeMatte: { _unit: "pixelsUnit", _value: 0 },
            //blur: { _unit: "pixelsUnit", _value: 5 },
            //noise: { _unit: "percentUnit", _value: 0 },
            //antiAlias: false,
            //transferSpec: { _obj: "shapeCurveType", name: "Linear" },
            //layerConceals: true,
          },
        },
      },
      {
        _obj: "set",
        _target: [{ _ref: "layer", _enum: "ordinal", _value: "targetEnum" }],
        to: { _obj: "layer", layerMaskAsGlobalMask: true },
      },
    ],
    {},
  );

  shadowLayer.fillOpacity = 0;
  duplicate.delete();
}

core
  .executeAsModal(buildDropShadowLayer, {
    commandName: "Build Drop Shadow Layer",
  })
  .catch((error: unknown) => {
    navigator.clipboard.writeText(
      `${error}\n${error && typeof error === "object" && "stack" in error ? error.stack : ""}`,
    );
    app.showAlert(`${error}\nSee system clipboard for possibly more details.`);
  });
