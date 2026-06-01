"use strict";
(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // src/shared/config.ts
  var DEFAULT_CONFIG = {
    backgroundColor: "#D9D9D9",
    backgroundColorVariableId: null,
    backgroundColorLibraryVariableKey: null,
    padding: { horizontal: 40, vertical: 40 },
    gridGap: { row: 40, column: 40 },
    gridTracks: { columns: 2, rows: 3 },
    applyDefaultBorder: true,
    variantProperties: [
      { name: "Breakpoint", defaultValue: "Mobile" },
      { name: "State", defaultValue: "Default" }
    ]
  };
  var CONFIG_KEY = "componetize.config.v1";
  function mergeWithDefaults(partial) {
    var _a, _b, _c;
    if (!partial) return cloneConfig(DEFAULT_CONFIG);
    return {
      backgroundColor: (_a = partial.backgroundColor) != null ? _a : DEFAULT_CONFIG.backgroundColor,
      backgroundColorVariableId: typeof partial.backgroundColorVariableId === "string" ? partial.backgroundColorVariableId : null,
      backgroundColorLibraryVariableKey: typeof partial.backgroundColorLibraryVariableKey === "string" ? partial.backgroundColorLibraryVariableKey : null,
      padding: normalizePadding(partial.padding),
      gridGap: __spreadValues(__spreadValues({}, DEFAULT_CONFIG.gridGap), (_b = partial.gridGap) != null ? _b : {}),
      gridTracks: __spreadValues(__spreadValues({}, DEFAULT_CONFIG.gridTracks), (_c = partial.gridTracks) != null ? _c : {}),
      applyDefaultBorder: typeof partial.applyDefaultBorder === "boolean" ? partial.applyDefaultBorder : DEFAULT_CONFIG.applyDefaultBorder,
      variantProperties: partial.variantProperties && partial.variantProperties.length > 0 ? partial.variantProperties.map((v) => __spreadValues({}, v)) : DEFAULT_CONFIG.variantProperties.map((v) => __spreadValues({}, v))
    };
  }
  function normalizePadding(input) {
    if (input && typeof input === "object") {
      const obj = input;
      if (typeof obj.horizontal === "number" && typeof obj.vertical === "number") {
        return { horizontal: obj.horizontal, vertical: obj.vertical };
      }
      if (typeof obj.left === "number" || typeof obj.right === "number" || typeof obj.top === "number" || typeof obj.bottom === "number") {
        const left = typeof obj.left === "number" ? obj.left : DEFAULT_CONFIG.padding.horizontal;
        const right = typeof obj.right === "number" ? obj.right : DEFAULT_CONFIG.padding.horizontal;
        const top = typeof obj.top === "number" ? obj.top : DEFAULT_CONFIG.padding.vertical;
        const bottom = typeof obj.bottom === "number" ? obj.bottom : DEFAULT_CONFIG.padding.vertical;
        return {
          horizontal: Math.round((left + right) / 2),
          vertical: Math.round((top + bottom) / 2)
        };
      }
    }
    return __spreadValues({}, DEFAULT_CONFIG.padding);
  }
  function cloneConfig(config) {
    return {
      backgroundColor: config.backgroundColor,
      backgroundColorVariableId: config.backgroundColorVariableId,
      backgroundColorLibraryVariableKey: config.backgroundColorLibraryVariableKey,
      padding: __spreadValues({}, config.padding),
      gridGap: __spreadValues({}, config.gridGap),
      gridTracks: __spreadValues({}, config.gridTracks),
      applyDefaultBorder: config.applyDefaultBorder,
      variantProperties: config.variantProperties.map((v) => __spreadValues({}, v))
    };
  }

  // src/code.ts
  var COMPONETIZABLE_TYPES = [
    "FRAME",
    "GROUP",
    "RECTANGLE",
    "ELLIPSE",
    "POLYGON",
    "STAR",
    "VECTOR",
    "TEXT",
    "LINE",
    "BOOLEAN_OPERATION"
  ];
  function loadConfig() {
    const raw = figma.root.getPluginData(CONFIG_KEY);
    if (!raw) return cloneConfig(DEFAULT_CONFIG);
    try {
      return mergeWithDefaults(JSON.parse(raw));
    } catch (e) {
      return cloneConfig(DEFAULT_CONFIG);
    }
  }
  function saveConfig(config) {
    figma.root.setPluginData(CONFIG_KEY, JSON.stringify(config));
  }
  function rgbToHex(rgb) {
    const to255 = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    const hex = (v) => to255(v).toString(16).padStart(2, "0").toUpperCase();
    return `#${hex(rgb.r)}${hex(rgb.g)}${hex(rgb.b)}`;
  }
  async function resolveVariableHex(variable) {
    const seen = /* @__PURE__ */ new Set();
    let current = variable;
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      const collection = await figma.variables.getVariableCollectionByIdAsync(
        current.variableCollectionId
      );
      if (!collection) return null;
      const modeId = collection.defaultModeId;
      const value = current.valuesByMode[modeId];
      if (value === void 0) return null;
      if (typeof value === "object" && value !== null && "type" in value && value.type === "VARIABLE_ALIAS") {
        current = await figma.variables.getVariableByIdAsync(value.id);
        continue;
      }
      if (typeof value === "object" && value !== null && "r" in value) {
        return rgbToHex(value);
      }
      return null;
    }
    return null;
  }
  async function loadLocalColorVariables() {
    const variables = await figma.variables.getLocalVariablesAsync("COLOR");
    const infos = [];
    for (const variable of variables) {
      const hex = await resolveVariableHex(variable);
      infos.push({
        source: "local",
        id: variable.id,
        name: variable.name,
        hex: hex != null ? hex : "#000000"
      });
    }
    return infos;
  }
  async function loadLibraryColorVariables() {
    const collections = await figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync();
    const infos = [];
    for (const collection of collections) {
      try {
        const variables = await figma.teamLibrary.getVariablesInLibraryCollectionAsync(
          collection.key
        );
        for (const variable of variables) {
          if (variable.resolvedType !== "COLOR") continue;
          infos.push({
            source: "library",
            key: variable.key,
            name: variable.name,
            libraryName: collection.libraryName
          });
        }
      } catch (err) {
        console.warn(
          `Failed to load library variables from ${collection.libraryName}`,
          err
        );
      }
    }
    return infos;
  }
  async function loadColorVariables() {
    const [local, library] = await Promise.all([
      loadLocalColorVariables().catch((err) => {
        console.warn("Failed to load local color variables", err);
        return [];
      }),
      loadLibraryColorVariables().catch((err) => {
        console.warn("Failed to load library color variables", err);
        return [];
      })
    ]);
    local.sort((a, b) => a.name.localeCompare(b.name));
    library.sort((a, b) => {
      if (a.source === "library" && b.source === "library") {
        const byLib = a.libraryName.localeCompare(b.libraryName);
        return byLib !== 0 ? byLib : a.name.localeCompare(b.name);
      }
      return 0;
    });
    return [...local, ...library];
  }
  function hexToRgb(hex) {
    const clean = hex.trim().replace(/^#/, "");
    const expanded = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
    const num = parseInt(expanded, 16);
    if (Number.isNaN(num)) return { r: 0.85, g: 0.85, b: 0.85 };
    return {
      r: (num >> 16 & 255) / 255,
      g: (num >> 8 & 255) / 255,
      b: (num & 255) / 255
    };
  }
  function uniqueName(base, used) {
    if (!used.has(base)) return base;
    let i = 2;
    while (used.has(`${base} ${i}`)) i++;
    return `${base} ${i}`;
  }
  function applyVariantName(component, config) {
    if (config.variantProperties.length === 0) return;
    component.name = config.variantProperties.map((v) => `${v.name.trim()}=${v.defaultValue.trim()}`).filter((s) => s.length > 1).join(", ");
  }
  async function buildBackgroundPaint(config) {
    const paint = { type: "SOLID", color: hexToRgb(config.backgroundColor) };
    try {
      let variable = null;
      if (config.backgroundColorLibraryVariableKey) {
        variable = await figma.variables.importVariableByKeyAsync(
          config.backgroundColorLibraryVariableKey
        );
      } else if (config.backgroundColorVariableId) {
        variable = await figma.variables.getVariableByIdAsync(
          config.backgroundColorVariableId
        );
      }
      if (!variable || variable.resolvedType !== "COLOR") return paint;
      return figma.variables.setBoundVariableForPaint(paint, "color", variable);
    } catch (err) {
      console.warn("Could not bind background color variable", err);
      return paint;
    }
  }
  async function applyWrapperStyle(set, config, variantWidth, variantHeight) {
    set.fills = [await buildBackgroundPaint(config)];
    if (config.applyDefaultBorder) {
      set.strokes = [
        { type: "SOLID", color: { r: 151 / 255, g: 71 / 255, b: 255 / 255 } }
      ];
      set.strokeWeight = 1;
      set.strokeAlign = "INSIDE";
      set.dashPattern = [10, 5];
    } else {
      set.strokes = [];
      set.dashPattern = [];
    }
    set.paddingTop = config.padding.vertical;
    set.paddingRight = config.padding.horizontal;
    set.paddingBottom = config.padding.vertical;
    set.paddingLeft = config.padding.horizontal;
    try {
      set.layoutMode = "GRID";
      set.gridColumnCount = Math.max(1, config.gridTracks.columns);
      set.gridRowCount = Math.max(1, config.gridTracks.rows);
      set.gridColumnGap = config.gridGap.column;
      set.gridRowGap = config.gridGap.row;
      for (const track of set.gridColumnSizes) {
        track.type = "FIXED";
        track.value = variantWidth;
      }
      for (const track of set.gridRowSizes) {
        track.type = "FIXED";
        track.value = variantHeight;
      }
      set.layoutSizingHorizontal = "HUG";
      set.layoutSizingVertical = "HUG";
      for (const track of set.gridColumnSizes) track.type = "HUG";
      for (const track of set.gridRowSizes) track.type = "HUG";
      return true;
    } catch (err) {
      console.warn("Grid layout not fully supported; using legacy variant spacing", err);
      set.itemSpacing = config.gridGap.column;
      set.counterAxisSpacing = config.gridGap.row;
      return false;
    }
  }
  function addTextProperties(set, component) {
    var _a;
    const textNodes = component.findAllWithCriteria({ types: ["TEXT"] });
    const used = /* @__PURE__ */ new Set();
    for (const textNode of textNodes) {
      const baseName = (textNode.name || "Text").trim() || "Text";
      const propName = uniqueName(baseName, used);
      used.add(propName);
      try {
        const propId = set.addComponentProperty(propName, "TEXT", textNode.characters);
        textNode.componentPropertyReferences = __spreadProps(__spreadValues({}, (_a = textNode.componentPropertyReferences) != null ? _a : {}), {
          characters: propId
        });
      } catch (err) {
        console.warn(`Failed to add text property "${propName}":`, err);
      }
    }
  }
  function isComponetizable(node) {
    return COMPONETIZABLE_TYPES.includes(node.type);
  }
  async function createLibraryComponent() {
    var _a;
    const selection = figma.currentPage.selection;
    if (selection.length !== 1) {
      figma.notify("Select exactly one element");
      figma.closePlugin();
      return;
    }
    const node = selection[0];
    if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") {
      figma.notify("Selection is already a component");
      figma.closePlugin();
      return;
    }
    if (node.type === "INSTANCE") {
      figma.notify("Cannot wrap an instance \u2014 detach it first");
      figma.closePlugin();
      return;
    }
    if (!isComponetizable(node)) {
      figma.notify(`Cannot wrap a ${node.type.toLowerCase()}`);
      figma.closePlugin();
      return;
    }
    const config = loadConfig();
    const originalX = node.x;
    const originalY = node.y;
    const originalWidth = node.width;
    const originalHeight = node.height;
    const originalName = node.name;
    const originalParent = (_a = node.parent) != null ? _a : figma.currentPage;
    const component = figma.createComponentFromNode(node);
    applyVariantName(component, config);
    const componentSet = figma.combineAsVariants([component], originalParent);
    componentSet.name = originalName;
    const grid = await applyWrapperStyle(componentSet, config, originalWidth, originalHeight);
    addTextProperties(componentSet, component);
    if (grid) {
      try {
        component.setGridChildPosition(0, 0);
      } catch (err) {
        console.warn("Could not pin variant to top-left grid cell", err);
      }
    }
    componentSet.x = originalX - config.padding.horizontal;
    componentSet.y = originalY - config.padding.vertical;
    figma.currentPage.selection = [componentSet];
    figma.viewport.scrollAndZoomIntoView([componentSet]);
    figma.notify("Library component created");
    figma.closePlugin();
  }
  function openSettings() {
    figma.showUI(__html__, { width: 360, height: 640, themeColors: true });
    let colorVariables = [];
    figma.ui.onmessage = async (msg) => {
      if (msg.type === "ui-ready") {
        colorVariables = await loadColorVariables();
        figma.ui.postMessage({
          type: "init",
          config: loadConfig(),
          colorVariables
        });
      } else if (msg.type === "save") {
        saveConfig(mergeWithDefaults(msg.config));
        figma.notify("Settings saved");
        figma.closePlugin();
      } else if (msg.type === "reset") {
        figma.ui.postMessage({
          type: "init",
          config: cloneConfig(DEFAULT_CONFIG),
          colorVariables
        });
      } else if (msg.type === "cancel") {
        figma.closePlugin();
      }
    };
  }
  if (figma.command === "settings") {
    openSettings();
  } else {
    createLibraryComponent();
  }
})();
