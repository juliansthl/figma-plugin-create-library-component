import {
  CONFIG_KEY,
  cloneConfig,
  DEFAULT_CONFIG,
  mergeWithDefaults,
  type Config,
} from "./shared/config";
import type { ColorVariableInfo, UiToCodeMessage } from "./shared/messages";

const COMPONETIZABLE_TYPES: ReadonlyArray<NodeType> = [
  "FRAME",
  "GROUP",
  "RECTANGLE",
  "ELLIPSE",
  "POLYGON",
  "STAR",
  "VECTOR",
  "TEXT",
  "LINE",
  "BOOLEAN_OPERATION",
];

function loadConfig(): Config {
  const raw = figma.root.getPluginData(CONFIG_KEY);
  if (!raw) return cloneConfig(DEFAULT_CONFIG);
  try {
    return mergeWithDefaults(JSON.parse(raw));
  } catch {
    return cloneConfig(DEFAULT_CONFIG);
  }
}

function saveConfig(config: Config): void {
  figma.root.setPluginData(CONFIG_KEY, JSON.stringify(config));
}

function rgbToHex(rgb: RGB | RGBA): string {
  const to255 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const hex = (v: number) => to255(v).toString(16).padStart(2, "0").toUpperCase();
  return `#${hex(rgb.r)}${hex(rgb.g)}${hex(rgb.b)}`;
}

async function resolveVariableHex(variable: Variable): Promise<string | null> {
  const seen = new Set<string>();
  let current: Variable | null = variable;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    const collection = await figma.variables.getVariableCollectionByIdAsync(
      current.variableCollectionId,
    );
    if (!collection) return null;
    const modeId = collection.defaultModeId;
    const value = current.valuesByMode[modeId];
    if (value === undefined) return null;
    if (typeof value === "object" && value !== null && "type" in value && value.type === "VARIABLE_ALIAS") {
      current = await figma.variables.getVariableByIdAsync(value.id);
      continue;
    }
    if (typeof value === "object" && value !== null && "r" in value) {
      return rgbToHex(value as RGB | RGBA);
    }
    return null;
  }
  return null;
}

async function loadLocalColorVariables(): Promise<ColorVariableInfo[]> {
  const variables = await figma.variables.getLocalVariablesAsync("COLOR");
  const infos: ColorVariableInfo[] = [];
  for (const variable of variables) {
    const hex = await resolveVariableHex(variable);
    infos.push({
      source: "local",
      id: variable.id,
      name: variable.name,
      hex: hex ?? "#000000",
    });
  }
  return infos;
}

async function loadLibraryColorVariables(): Promise<ColorVariableInfo[]> {
  const collections = await figma.teamLibrary.getAvailableLibraryVariableCollectionsAsync();
  const infos: ColorVariableInfo[] = [];
  for (const collection of collections) {
    try {
      const variables = await figma.teamLibrary.getVariablesInLibraryCollectionAsync(
        collection.key,
      );
      for (const variable of variables) {
        if (variable.resolvedType !== "COLOR") continue;
        infos.push({
          source: "library",
          key: variable.key,
          name: variable.name,
          libraryName: collection.libraryName,
        });
      }
    } catch (err) {
      console.warn(
        `Failed to load library variables from ${collection.libraryName}`,
        err,
      );
    }
  }
  return infos;
}

async function loadColorVariables(): Promise<ColorVariableInfo[]> {
  const [local, library] = await Promise.all([
    loadLocalColorVariables().catch((err) => {
      console.warn("Failed to load local color variables", err);
      return [] as ColorVariableInfo[];
    }),
    loadLibraryColorVariables().catch((err) => {
      console.warn("Failed to load library color variables", err);
      return [] as ColorVariableInfo[];
    }),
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

function hexToRgb(hex: string): RGB {
  const clean = hex.trim().replace(/^#/, "");
  const expanded =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(expanded, 16);
  if (Number.isNaN(num)) return { r: 0.85, g: 0.85, b: 0.85 };
  return {
    r: ((num >> 16) & 0xff) / 255,
    g: ((num >> 8) & 0xff) / 255,
    b: (num & 0xff) / 255,
  };
}

function uniqueName(base: string, used: Set<string>): string {
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
}

function applyVariantName(component: ComponentNode, config: Config): void {
  if (config.variantProperties.length === 0) return;
  component.name = config.variantProperties
    .map((v) => `${v.name.trim()}=${v.defaultValue.trim()}`)
    .filter((s) => s.length > 1)
    .join(", ");
}

async function buildBackgroundPaint(config: Config): Promise<SolidPaint> {
  const paint: SolidPaint = { type: "SOLID", color: hexToRgb(config.backgroundColor) };
  try {
    let variable: Variable | null = null;
    if (config.backgroundColorLibraryVariableKey) {
      variable = await figma.variables.importVariableByKeyAsync(
        config.backgroundColorLibraryVariableKey,
      );
    } else if (config.backgroundColorVariableId) {
      variable = await figma.variables.getVariableByIdAsync(
        config.backgroundColorVariableId,
      );
    }
    if (!variable || variable.resolvedType !== "COLOR") return paint;
    return figma.variables.setBoundVariableForPaint(paint, "color", variable);
  } catch (err) {
    console.warn("Could not bind background color variable", err);
    return paint;
  }
}

async function applyWrapperStyle(
  set: ComponentSetNode,
  config: Config,
  variantWidth: number,
  variantHeight: number,
): Promise<boolean> {
  set.fills = [await buildBackgroundPaint(config)];
  if (config.applyDefaultBorder) {
    set.strokes = [
      { type: "SOLID", color: { r: 0x97 / 255, g: 0x47 / 255, b: 0xff / 255 } },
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
    (set as unknown as { itemSpacing?: number }).itemSpacing = config.gridGap.column;
    (set as unknown as { counterAxisSpacing?: number }).counterAxisSpacing =
      config.gridGap.row;
    return false;
  }
}

function addTextProperties(set: ComponentSetNode, component: ComponentNode): void {
  const textNodes = component.findAllWithCriteria({ types: ["TEXT"] });
  const used = new Set<string>();
  for (const textNode of textNodes) {
    const baseName = (textNode.name || "Text").trim() || "Text";
    const propName = uniqueName(baseName, used);
    used.add(propName);
    try {
      const propId = set.addComponentProperty(propName, "TEXT", textNode.characters);
      textNode.componentPropertyReferences = {
        ...(textNode.componentPropertyReferences ?? {}),
        characters: propId,
      };
    } catch (err) {
      console.warn(`Failed to add text property "${propName}":`, err);
    }
  }
}

function isComponetizable(node: SceneNode): boolean {
  return (COMPONETIZABLE_TYPES as ReadonlyArray<string>).includes(node.type);
}

async function createLibraryComponent(): Promise<void> {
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
    figma.notify("Cannot wrap an instance — detach it first");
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
  const originalParent = node.parent ?? figma.currentPage;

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

function openSettings(): void {
  figma.showUI(__html__, { width: 360, height: 640, themeColors: true });

  let colorVariables: ColorVariableInfo[] = [];

  figma.ui.onmessage = async (msg: UiToCodeMessage) => {
    if (msg.type === "ui-ready") {
      colorVariables = await loadColorVariables();
      figma.ui.postMessage({
        type: "init",
        config: loadConfig(),
        colorVariables,
      });
    } else if (msg.type === "save") {
      saveConfig(mergeWithDefaults(msg.config));
      figma.notify("Settings saved");
      figma.closePlugin();
    } else if (msg.type === "reset") {
      figma.ui.postMessage({
        type: "init",
        config: cloneConfig(DEFAULT_CONFIG),
        colorVariables,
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
