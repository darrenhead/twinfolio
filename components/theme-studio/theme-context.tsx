"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type Dispatch,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";

import { applyThemeToDocument } from "@/lib/theme/apply-theme";
import { DEFAULT_PRESET } from "@/lib/theme/presets";
import {
  type ColorToken,
  type ShadowPreset,
  type ThemeMode,
  type ThemePayload,
} from "@/lib/theme/schema";

/**
 * Trimmed Theme Studio context — a single-tenant, zero-database port of
 * darrenhead.com's studio. NO Supabase, save-to-cloud, sharing, quota, undo
 * history, or slug tracking: this is a local editor over the live theme.css.
 *
 * State is the minimum the UI needs:
 *   - `payload`       the full ThemePayload being edited
 *   - `mode`          which mode (light/dark) the editor + preview render
 *   - `presetName`    label shown in the topbar ("Custom", a preset name, …)
 *   - `previewBlock`  which preview block the right pane shows
 */

/** The right-pane preview block IDs. */
export type PreviewBlock = "site" | "palette" | "cards" | "dashboard" | "typography";

/** Meta keys editable through the `set-meta` action. */
export type MetaKey =
  | "radius"
  | "font-sans"
  | "font-serif"
  | "font-mono"
  | "letter-spacing"
  | "shadow";

type Action =
  | { type: "set-payload"; payload: ThemePayload; presetName: string }
  | { type: "set-color"; mode: ThemeMode; token: ColorToken; value: string; customLabel: string }
  | { type: "set-meta"; key: MetaKey; value: string; customLabel: string }
  | { type: "apply-preset"; name: string; payload: ThemePayload }
  | { type: "set-mode"; mode: ThemeMode }
  | { type: "set-preview-block"; block: PreviewBlock };

type State = {
  payload: ThemePayload;
  mode: ThemeMode;
  presetName: string;
  previewBlock: PreviewBlock;
};

const INITIAL: State = {
  payload: DEFAULT_PRESET.payload,
  mode: "light",
  presetName: DEFAULT_PRESET.name,
  previewBlock: "site",
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "set-payload":
      return {
        ...state,
        payload: action.payload,
        presetName: action.presetName,
      };
    case "set-color":
      return {
        ...state,
        presetName: action.customLabel,
        payload: {
          ...state.payload,
          [action.mode]: {
            ...state.payload[action.mode],
            [action.token]: action.value,
          },
        },
      };
    case "set-meta": {
      // `shadow` is a constrained enum at the schema level; the dispatcher
      // (other-panel) only ever sends a valid ShadowPreset, so a plain cast is
      // safe here. Everything else is a free CSS string.
      const value =
        action.key === "shadow" ? (action.value as ShadowPreset) : action.value;
      return {
        ...state,
        presetName: action.customLabel,
        payload: {
          ...state.payload,
          theme: { ...state.payload.theme, [action.key]: value },
        },
      };
    }
    case "apply-preset":
      return { ...state, payload: action.payload, presetName: action.name };
    case "set-mode":
      return { ...state, mode: action.mode };
    case "set-preview-block":
      return { ...state, previewBlock: action.block };
    default:
      return state;
  }
}

type ThemeStudioContextValue = State & {
  dispatch: Dispatch<Action>;
  setColor: (mode: ThemeMode, token: ColorToken, value: string) => void;
  setMeta: (key: MetaKey, value: string) => void;
  applyPreset: (name: string, payload: ThemePayload) => void;
  setMode: (mode: ThemeMode) => void;
  setPreviewBlock: (block: PreviewBlock) => void;
  /** True once the live theme.css has been fetched (or the fetch failed and we
   *  fell back to the default preset). Lets the shell skip a flash of default. */
  hydrated: boolean;
  /** Git-mode: saving the theme commits + redeploys (publishes to the live
   *  site). Reframes the studio's save as "Apply & Publish". */
  publishes: boolean;
};

const ThemeStudioContext = createContext<ThemeStudioContextValue | null>(null);

export function ThemeStudioProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("themeStudio");
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const [hydrated, setHydrated] = useState(false);
  const [publishes, setPublishes] = useState(false);

  // Hydrate from the LIVE theme.css (GET /api/theme) so an Apply & Save never
  // clobbers the current theme with a default preset. Falls back silently to
  // the default preset already in state on any failure.
  useEffect(() => {
    let cancelled = false;
    // no-store: always hydrate from the CURRENT saved theme.css, never a stale
    // cached response (which would load an out-of-date theme into the studio).
    fetch("/api/theme", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { payload?: ThemePayload; publishes?: boolean } | null) => {
        if (cancelled) return;
        if (data?.payload) {
          dispatch({
            type: "set-payload",
            payload: data.payload,
            presetName: t("presetCurrentTheme"),
          });
        }
        setPublishes(Boolean(data?.publishes));
        setHydrated(true);
      })
      .catch(() => {
        if (!cancelled) setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // LIVE WHOLE-APP PREVIEW: while the studio is mounted, apply the draft theme
  // to <html> so the entire app (sidebar, admin chrome, every surface) reflects
  // it in real time. Cleanup restores the saved theme when you leave the studio.
  useEffect(() => {
    return applyThemeToDocument(state.payload, state.mode);
  }, [state.payload, state.mode]);

  const setColor = useCallback(
    (mode: ThemeMode, token: ColorToken, value: string) =>
      dispatch({ type: "set-color", mode, token, value, customLabel: t("presetCustom") }),
    [t],
  );
  const setMeta = useCallback(
    (key: MetaKey, value: string) =>
      dispatch({ type: "set-meta", key, value, customLabel: t("presetCustom") }),
    [t],
  );
  const applyPreset = useCallback(
    (name: string, payload: ThemePayload) =>
      dispatch({ type: "apply-preset", name, payload }),
    [],
  );
  const setMode = useCallback(
    (mode: ThemeMode) => dispatch({ type: "set-mode", mode }),
    [],
  );
  const setPreviewBlock = useCallback(
    (block: PreviewBlock) => dispatch({ type: "set-preview-block", block }),
    [],
  );

  const value = useMemo<ThemeStudioContextValue>(
    () => ({
      ...state,
      dispatch,
      setColor,
      setMeta,
      applyPreset,
      setMode,
      setPreviewBlock,
      hydrated,
      publishes,
    }),
    [state, setColor, setMeta, applyPreset, setMode, setPreviewBlock, hydrated, publishes],
  );

  return (
    <ThemeStudioContext.Provider value={value}>
      {children}
    </ThemeStudioContext.Provider>
  );
}

export function useThemeStudio(): ThemeStudioContextValue {
  const ctx = useContext(ThemeStudioContext);
  if (!ctx) {
    throw new Error("useThemeStudio must be used within ThemeStudioProvider");
  }
  return ctx;
}
