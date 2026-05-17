import { DarkTheme, DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AgentDockThemeProvider, useAgentDockTheme, type ThemePreference } from "@agentdock/ui";
import { ApprovalQueueScreen } from "./src/screens/ApprovalQueueScreen";
import { DeviceListScreen } from "./src/screens/DeviceListScreen";
import { DiffScreen } from "./src/screens/DiffScreen";
import { NotificationsScreen } from "./src/screens/NotificationsScreen";
import { PairingScreen } from "./src/screens/PairingScreen";
import { ProjectListScreen } from "./src/screens/ProjectListScreen";
import { ProjectSessionsScreen } from "./src/screens/ProjectSessionsScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { SignInScreen } from "./src/screens/SignInScreen";
import { TaskScreen } from "./src/screens/TaskScreen";
import { getSecureValue, saveSecureValue } from "./src/services/storage";

export type RootStackParamList = {
  SignIn: undefined;
  Pairing: undefined;
  Devices: undefined;
  Projects: undefined;
  ProjectSessions: { projectId: string; projectName: string };
  Task: { projectId: string; projectName: string; sessionId?: string; threadId?: string };
  Diff: { projectId: string };
  Approvals: undefined;
  Notifications: undefined;
  Settings: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const themePreferenceKey = "agentdock.themePreference";

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export default function App() {
  const [themePreference, setThemePreference] = useState<ThemePreference>("system");

  useEffect(() => {
    let mounted = true;
    async function loadThemePreference() {
      try {
        const storedPreference = await getSecureValue(themePreferenceKey);
        if (mounted && isThemePreference(storedPreference)) {
          setThemePreference(storedPreference);
        }
      } catch {
        // Theme preference is non-critical; fall back to the system setting.
      }
    }
    void loadThemePreference();
    return () => {
      mounted = false;
    };
  }, []);

  const handleThemePreferenceChange = useCallback((nextPreference: ThemePreference) => {
    setThemePreference(nextPreference);
    void saveSecureValue(themePreferenceKey, nextPreference).catch(() => undefined);
  }, []);

  return (
    <SafeAreaProvider>
      <AgentDockThemeProvider preference={themePreference} onPreferenceChange={handleThemePreferenceChange}>
        <ThemedNavigator />
      </AgentDockThemeProvider>
    </SafeAreaProvider>
  );
}

function ThemedNavigator() {
  const { theme } = useAgentDockTheme();
  const baseTheme = theme.isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = useMemo(
    () => ({
      ...baseTheme,
      colors: {
        ...baseTheme.colors,
        background: theme.colors.background,
        border: theme.colors.border,
        card: theme.colors.surface,
        notification: theme.colors.danger,
        primary: theme.colors.primary,
        text: theme.colors.text
      }
    }),
    [baseTheme, theme]
  );

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        initialRouteName="SignIn"
        screenOptions={{
          contentStyle: { backgroundColor: theme.colors.background },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.text,
          headerTitleStyle: {
            fontSize: 17,
            fontWeight: "800"
          }
        }}
      >
        <Stack.Screen name="SignIn" component={SignInScreen} options={{ title: "AgentDock" }} />
        <Stack.Screen name="Pairing" component={PairingScreen} options={{ title: "Pair Device" }} />
        <Stack.Screen name="Devices" component={DeviceListScreen} options={{ title: "Devices" }} />
        <Stack.Screen name="Projects" component={ProjectListScreen} options={{ title: "Projects" }} />
        <Stack.Screen name="ProjectSessions" component={ProjectSessionsScreen} options={{ title: "Chats" }} />
        <Stack.Screen name="Task" component={TaskScreen} options={{ title: "Task" }} />
        <Stack.Screen name="Diff" component={DiffScreen} options={{ title: "Changed Files" }} />
        <Stack.Screen name="Approvals" component={ApprovalQueueScreen} options={{ title: "Approvals" }} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: "Notifications" }} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: "Settings" }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
