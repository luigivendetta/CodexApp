import type { ReactNode } from "react";
import { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

export type AgentDockColorScheme = "light" | "dark";
export type ThemePreference = "system" | AgentDockColorScheme;

const lightColors = {
  accent: "#0f9f8f",
  accentSoft: "#dff8f4",
  background: "#f5f7fb",
  border: "#d8dee9",
  borderStrong: "#b8c2d4",
  cardShadow: "#0f172a",
  danger: "#dc2626",
  dangerSoft: "#fee2e2",
  input: "#ffffff",
  muted: "#64748b",
  placeholder: "#94a3b8",
  primary: "#2457d6",
  primaryPressed: "#1d46ad",
  primarySoft: "#e6edff",
  success: "#138a55",
  successSoft: "#ddfbe8",
  surface: "#ffffff",
  surfaceElevated: "#ffffff",
  surfaceMuted: "#eef2f7",
  text: "#111827",
  textInverse: "#ffffff",
  warning: "#b45309",
  warningSoft: "#fef3c7"
};

const darkColors = {
  accent: "#5eead4",
  accentSoft: "rgba(94, 234, 212, 0.16)",
  background: "#000000",
  border: "rgba(255, 255, 255, 0.10)",
  borderStrong: "rgba(255, 255, 255, 0.18)",
  cardShadow: "#000000",
  danger: "#fb7185",
  dangerSoft: "rgba(251, 113, 133, 0.14)",
  input: "#151517",
  muted: "#a1a1aa",
  placeholder: "#71717a",
  primary: "#3b82f6",
  primaryPressed: "#2563eb",
  primarySoft: "rgba(59, 130, 246, 0.16)",
  success: "#86efac",
  successSoft: "rgba(134, 239, 172, 0.14)",
  surface: "#050505",
  surfaceElevated: "#151517",
  surfaceMuted: "#1c1c1f",
  text: "#f4f4f5",
  textInverse: "#000000",
  warning: "#fbbf24",
  warningSoft: "rgba(251, 191, 36, 0.14)"
};

export function createAgentDockTheme(scheme: AgentDockColorScheme) {
  const colors = scheme === "dark" ? darkColors : lightColors;

  return {
    colors,
    isDark: scheme === "dark",
    radius: {
      sm: 6,
      md: 8,
      lg: 12
    },
    scheme,
    shadow: {
      card: {
        elevation: scheme === "dark" ? 0 : 2,
        shadowColor: colors.cardShadow,
        shadowOffset: { height: 10, width: 0 },
        shadowOpacity: scheme === "dark" ? 0 : 0.08,
        shadowRadius: 18
      }
    },
    spacing: {
      xs: 4,
      sm: 8,
      md: 12,
      lg: 16,
      xl: 20,
      xxl: 28
    },
    typography: {
      body: 15,
      caption: 12,
      label: 13,
      title: 30
    }
  };
}

export type AgentDockTheme = ReturnType<typeof createAgentDockTheme>;

type AgentDockThemeContextValue = {
  colorScheme: AgentDockColorScheme;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  theme: AgentDockTheme;
};

const defaultTheme = createAgentDockTheme("light");

const AgentDockThemeContext = createContext<AgentDockThemeContextValue>({
  colorScheme: "light",
  preference: "system",
  setPreference: () => undefined,
  theme: defaultTheme
});

type AgentDockThemeProviderProps = {
  children: ReactNode;
  initialPreference?: ThemePreference;
  onPreferenceChange?: (preference: ThemePreference) => void;
  preference?: ThemePreference;
};

export function AgentDockThemeProvider({
  children,
  initialPreference = "system",
  onPreferenceChange,
  preference,
}: AgentDockThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [internalPreference, setInternalPreference] = useState<ThemePreference>(initialPreference);
  const activePreference = preference ?? internalPreference;
  const colorScheme: AgentDockColorScheme =
    activePreference === "system" ? (systemScheme === "dark" ? "dark" : "light") : activePreference;
  const theme = useMemo(() => createAgentDockTheme(colorScheme), [colorScheme]);

  const value = useMemo<AgentDockThemeContextValue>(
    () => ({
      colorScheme,
      preference: activePreference,
      setPreference(nextPreference) {
        if (preference === undefined) {
          setInternalPreference(nextPreference);
        }
        onPreferenceChange?.(nextPreference);
      },
      theme
    }),
    [activePreference, colorScheme, onPreferenceChange, preference, theme]
  );

  return <AgentDockThemeContext.Provider value={value}>{children}</AgentDockThemeContext.Provider>;
}

export function useAgentDockTheme() {
  return useContext(AgentDockThemeContext);
}
