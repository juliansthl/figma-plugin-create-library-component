export type Padding = {
  horizontal: number;
  vertical: number;
};

export type GridGap = {
  row: number;
  column: number;
};

export type GridTracks = {
  columns: number;
  rows: number;
};

export type VariantProperty = {
  name: string;
  defaultValue: string;
};

export type Config = {
  backgroundColor: string;
  backgroundColorVariableId: string | null;
  backgroundColorLibraryVariableKey: string | null;
  padding: Padding;
  gridGap: GridGap;
  gridTracks: GridTracks;
  applyDefaultBorder: boolean;
  variantProperties: VariantProperty[];
};

export const DEFAULT_CONFIG: Config = {
  backgroundColor: "#D9D9D9",
  backgroundColorVariableId: null,
  backgroundColorLibraryVariableKey: null,
  padding: { horizontal: 40, vertical: 40 },
  gridGap: { row: 40, column: 40 },
  gridTracks: { columns: 2, rows: 3 },
  applyDefaultBorder: true,
  variantProperties: [
    { name: "Breakpoint", defaultValue: "Mobile" },
    { name: "State", defaultValue: "Default" },
  ],
};

export const CONFIG_KEY = "componetize.config.v1";

export function mergeWithDefaults(partial: Partial<Config> | null | undefined): Config {
  if (!partial) return cloneConfig(DEFAULT_CONFIG);
  return {
    backgroundColor: partial.backgroundColor ?? DEFAULT_CONFIG.backgroundColor,
    backgroundColorVariableId:
      typeof partial.backgroundColorVariableId === "string"
        ? partial.backgroundColorVariableId
        : null,
    backgroundColorLibraryVariableKey:
      typeof partial.backgroundColorLibraryVariableKey === "string"
        ? partial.backgroundColorLibraryVariableKey
        : null,
    padding: normalizePadding(partial.padding),
    gridGap: { ...DEFAULT_CONFIG.gridGap, ...(partial.gridGap ?? {}) },
    gridTracks: { ...DEFAULT_CONFIG.gridTracks, ...(partial.gridTracks ?? {}) },
    applyDefaultBorder:
      typeof partial.applyDefaultBorder === "boolean"
        ? partial.applyDefaultBorder
        : DEFAULT_CONFIG.applyDefaultBorder,
    variantProperties:
      partial.variantProperties && partial.variantProperties.length > 0
        ? partial.variantProperties.map((v) => ({ ...v }))
        : DEFAULT_CONFIG.variantProperties.map((v) => ({ ...v })),
  };
}

function normalizePadding(input: unknown): Padding {
  if (input && typeof input === "object") {
    const obj = input as Record<string, unknown>;
    if (typeof obj.horizontal === "number" && typeof obj.vertical === "number") {
      return { horizontal: obj.horizontal, vertical: obj.vertical };
    }
    if (
      typeof obj.left === "number" ||
      typeof obj.right === "number" ||
      typeof obj.top === "number" ||
      typeof obj.bottom === "number"
    ) {
      const left = typeof obj.left === "number" ? obj.left : DEFAULT_CONFIG.padding.horizontal;
      const right =
        typeof obj.right === "number" ? obj.right : DEFAULT_CONFIG.padding.horizontal;
      const top = typeof obj.top === "number" ? obj.top : DEFAULT_CONFIG.padding.vertical;
      const bottom =
        typeof obj.bottom === "number" ? obj.bottom : DEFAULT_CONFIG.padding.vertical;
      return {
        horizontal: Math.round((left + right) / 2),
        vertical: Math.round((top + bottom) / 2),
      };
    }
  }
  return { ...DEFAULT_CONFIG.padding };
}

export function cloneConfig(config: Config): Config {
  return {
    backgroundColor: config.backgroundColor,
    backgroundColorVariableId: config.backgroundColorVariableId,
    backgroundColorLibraryVariableKey: config.backgroundColorLibraryVariableKey,
    padding: { ...config.padding },
    gridGap: { ...config.gridGap },
    gridTracks: { ...config.gridTracks },
    applyDefaultBorder: config.applyDefaultBorder,
    variantProperties: config.variantProperties.map((v) => ({ ...v })),
  };
}
