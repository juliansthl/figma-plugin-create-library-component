import {
  Bold,
  Button,
  Columns,
  Container,
  Divider,
  Dropdown,
  type DropdownOption,
  IconAutoLayoutPaddingHorizontal24,
  IconAutoLayoutPaddingVertical24,
  IconAutoLayoutSpacingHorizontal24,
  IconAutoLayoutSpacingVertical24,
  IconButton,
  IconClose16,
  IconGridColumn24,
  IconGridRow24,
  Link,
  SegmentedControl,
  Stack,
  Text,
  Textbox,
  TextboxColor,
  TextboxNumeric,
  Toggle,
  VerticalSpace,
} from "@create-figma-plugin/ui";
import { useCallback, useEffect, useState } from "preact/hooks";
import {
  cloneConfig,
  DEFAULT_CONFIG,
  mergeWithDefaults,
  type Config,
} from "../shared/config";
import type {
  CodeToUiMessage,
  ColorVariableInfo,
  UiToCodeMessage,
} from "../shared/messages";

type BackgroundMode = "custom" | "variable";

function send(msg: UiToCodeMessage): void {
  parent.postMessage({ pluginMessage: msg }, "*");
}

function stripHash(hex: string): string {
  return hex.replace(/^#/, "");
}

function SectionHeading({
  children,
  first = false,
}: {
  children: string;
  first?: boolean;
}) {
  return (
    <>
      {first ? null : (
        <>
          <VerticalSpace space="medium" />
          <Divider />
          <VerticalSpace space="medium" />
        </>
      )}
      <Text>
        <Bold>{children}</Bold>
      </Text>
      <VerticalSpace space="small" />
    </>
  );
}


export function App() {
  const [config, setConfig] = useState<Config>(cloneConfig(DEFAULT_CONFIG));
  const [colorVariables, setColorVariables] = useState<ColorVariableInfo[]>([]);
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>("custom");

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      const msg = event.data?.pluginMessage as CodeToUiMessage | undefined;
      if (msg && msg.type === "init") {
        const merged = mergeWithDefaults(msg.config);
        setConfig(merged);
        setColorVariables(msg.colorVariables ?? []);
        setBackgroundMode(
          merged.backgroundColorVariableId || merged.backgroundColorLibraryVariableKey
            ? "variable"
            : "custom",
        );
      }
    }
    window.addEventListener("message", handleMessage);
    send({ type: "ui-ready" });
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const localVars = colorVariables.filter(
    (v): v is Extract<ColorVariableInfo, { source: "local" }> => v.source === "local",
  );
  const libraryVars = colorVariables.filter(
    (v): v is Extract<ColorVariableInfo, { source: "library" }> => v.source === "library",
  );

  let variableValue: string | null = null;
  if (config.backgroundColorLibraryVariableKey) {
    variableValue = `lib:${config.backgroundColorLibraryVariableKey}`;
  } else if (config.backgroundColorVariableId) {
    variableValue = `local:${config.backgroundColorVariableId}`;
  }

  const variableOptions: DropdownOption[] = [];
  if (localVars.length > 0) {
    variableOptions.push({ header: "Local variables" });
    for (const v of localVars) {
      variableOptions.push({ value: `local:${v.id}`, text: v.name });
    }
  }
  const libsByName = new Map<string, typeof libraryVars>();
  for (const v of libraryVars) {
    const list = libsByName.get(v.libraryName) ?? [];
    list.push(v);
    libsByName.set(v.libraryName, list);
  }
  let firstLibrary = true;
  for (const [libName, vars] of libsByName) {
    if (!firstLibrary || localVars.length > 0) variableOptions.push("-");
    firstLibrary = false;
    variableOptions.push({ header: libName });
    for (const v of vars) {
      variableOptions.push({ value: `lib:${v.key}`, text: v.name });
    }
  }
  const noVariablesAvailable = variableOptions.length === 0;

  const onSave = useCallback(() => {
    const cleaned = mergeWithDefaults({
      ...config,
      variantProperties: config.variantProperties.filter(
        (v) => v.name.trim() && v.defaultValue.trim(),
      ),
    });
    send({ type: "save", config: cleaned });
  }, [config]);

  const onCancel = useCallback(() => send({ type: "cancel" }), []);
  const onReset = useCallback(() => send({ type: "reset" }), []);

  const setPadding = (key: keyof Config["padding"]) => (value: number | null) => {
    setConfig((c) => ({
      ...c,
      padding: { ...c.padding, [key]: value ?? 0 },
    }));
  };

  const setGap = (key: keyof Config["gridGap"]) => (value: number | null) => {
    setConfig((c) => ({
      ...c,
      gridGap: { ...c.gridGap, [key]: value ?? 0 },
    }));
  };

  const setTracks =
    (key: keyof Config["gridTracks"]) => (value: number | null) => {
      setConfig((c) => ({
        ...c,
        gridTracks: { ...c.gridTracks, [key]: Math.max(1, value ?? 1) },
      }));
    };

  const setVariantName = (index: number) => (value: string) => {
    setConfig((c) => {
      const next = c.variantProperties.map((v, i) =>
        i === index ? { ...v, name: value } : v,
      );
      return { ...c, variantProperties: next };
    });
  };

  const setVariantValue = (index: number) => (value: string) => {
    setConfig((c) => {
      const next = c.variantProperties.map((v, i) =>
        i === index ? { ...v, defaultValue: value } : v,
      );
      return { ...c, variantProperties: next };
    });
  };

  const removeVariant = (index: number) => () => {
    setConfig((c) => ({
      ...c,
      variantProperties: c.variantProperties.filter((_, i) => i !== index),
    }));
  };

  const addVariant = () => {
    setConfig((c) => ({
      ...c,
      variantProperties: [...c.variantProperties, { name: "", defaultValue: "" }],
    }));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh" }}>
      <div style={{ flex: 1, overflowY: "auto" }}>
        <Container space="medium">
          <VerticalSpace space="medium" />

          <SectionHeading first>Variant properties</SectionHeading>
          <Stack space="extraSmall">
            {config.variantProperties.map((variant, idx) => (
              <div
                key={idx}
                style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 4 }}
              >
                <Textbox
                  value={variant.name}
                  placeholder="Property"
                  onValueInput={setVariantName(idx)}
                />
                <Textbox
                  value={variant.defaultValue}
                  placeholder="Default value"
                  onValueInput={setVariantValue(idx)}
                />
                <IconButton onClick={removeVariant(idx)}>
                  <IconClose16 />
                </IconButton>
              </div>
            ))}
          </Stack>
          <VerticalSpace space="extraSmall" />
          <Button secondary fullWidth onClick={addVariant}>
            Add variant property
          </Button>

          <SectionHeading>Layout</SectionHeading>
          <Columns space="extraSmall">
            <TextboxNumeric
              icon={<IconGridColumn24 />}
              value={String(config.gridTracks.columns)}
              onNumericValueInput={setTracks("columns")}
              minimum={1}
              integer
            />
            <TextboxNumeric
              icon={<IconGridRow24 />}
              value={String(config.gridTracks.rows)}
              onNumericValueInput={setTracks("rows")}
              minimum={1}
              integer
            />
          </Columns>
          <VerticalSpace space="extraSmall" />
          <Columns space="extraSmall">
            <TextboxNumeric
              icon={<IconAutoLayoutSpacingHorizontal24 />}
              value={String(config.gridGap.column)}
              onNumericValueInput={setGap("column")}
              minimum={0}
            />
            <TextboxNumeric
              icon={<IconAutoLayoutSpacingVertical24 />}
              value={String(config.gridGap.row)}
              onNumericValueInput={setGap("row")}
              minimum={0}
            />
          </Columns>
          <VerticalSpace space="extraSmall" />
          <Columns space="extraSmall">
            <TextboxNumeric
              icon={<IconAutoLayoutPaddingHorizontal24 />}
              value={String(config.padding.horizontal)}
              onNumericValueInput={setPadding("horizontal")}
              minimum={0}
            />
            <TextboxNumeric
              icon={<IconAutoLayoutPaddingVertical24 />}
              value={String(config.padding.vertical)}
              onNumericValueInput={setPadding("vertical")}
              minimum={0}
            />
          </Columns>

          <SectionHeading>Fill</SectionHeading>
          <div style={{ display: "inline-flex" }}>
            <SegmentedControl
              value={backgroundMode}
              options={[
                { value: "custom", children: "Custom" },
                {
                  value: "variable",
                  children: "Variable",
                  disabled: noVariablesAvailable,
                },
              ]}
              onValueChange={(value) => {
                const next = value as BackgroundMode;
                setBackgroundMode(next);
                if (next === "custom") {
                  setConfig((c) => ({
                    ...c,
                    backgroundColorVariableId: null,
                    backgroundColorLibraryVariableKey: null,
                  }));
                }
              }}
            />
          </div>
          <VerticalSpace space="extraSmall" />
          {backgroundMode === "custom" ? (
            <TextboxColor
              hexColor={stripHash(config.backgroundColor)}
              opacity="100"
              onHexColorValueInput={(value) =>
                setConfig((c) => ({ ...c, backgroundColor: "#" + value.toUpperCase() }))
              }
            />
          ) : (
            <Dropdown
              options={variableOptions}
              value={variableValue}
              placeholder="Select a color variable…"
              onValueChange={(value) =>
                setConfig((c) => {
                  if (value.startsWith("local:")) {
                    return {
                      ...c,
                      backgroundColorVariableId: value.slice("local:".length),
                      backgroundColorLibraryVariableKey: null,
                    };
                  }
                  if (value.startsWith("lib:")) {
                    return {
                      ...c,
                      backgroundColorVariableId: null,
                      backgroundColorLibraryVariableKey: value.slice("lib:".length),
                    };
                  }
                  return c;
                })
              }
            />
          )}

          <SectionHeading>Stroke</SectionHeading>
          <Toggle
            value={config.applyDefaultBorder}
            onValueChange={(value) =>
              setConfig((c) => ({ ...c, applyDefaultBorder: value }))
            }
          >
            <Text>Apply default Figma style</Text>
          </Toggle>

          <VerticalSpace space="medium" />
        </Container>
      </div>

      <div class="footer">
        <Link
          href="#"
          onClick={(e: Event) => {
            e.preventDefault();
            onReset();
          }}
        >
          Reset to defaults
        </Link>
        <div class="footer-right">
          <Button secondary onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onSave}>Save</Button>
        </div>
      </div>
    </div>
  );
}
