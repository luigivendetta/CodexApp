import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { Button, Card, useAgentDockTheme } from "@agentdock/ui";
import type { RootStackParamList } from "../../App";
import { getOrCreateMobilePublicKey } from "../services/deviceKeys";
import { api } from "../services/api";
import { useScreenStyles } from "./screenStyles";

type Props = NativeStackScreenProps<RootStackParamList, "SignIn">;

export function SignInScreen({ navigation }: Props) {
  const styles = useScreenStyles();
  const { theme } = useAgentDockTheme();
  const [email, setEmail] = useState("developer@example.com");
  const [loading, setLoading] = useState(false);

  async function signIn() {
    try {
      setLoading(true);
      await api.login(email);
      const publicKey = await getOrCreateMobilePublicKey();
      await api.registerMobileDevice("My phone", publicKey);
      navigation.replace("Devices");
    } catch (error) {
      Alert.alert("Sign in failed", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.centeredContainer}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Secure desktop bridge</Text>
        <Text style={styles.title}>AgentDock Mobile</Text>
        <Text style={styles.subtitle}>
          Start tasks, review responses, and inspect changes from your phone while code execution stays on your computer.
        </Text>
      </View>
      <Card style={styles.heroCard}>
        <View style={styles.stack}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            autoCapitalize="none"
            keyboardType="email-address"
            onChangeText={setEmail}
            placeholder="developer@example.com"
            placeholderTextColor={theme.colors.placeholder}
            selectionColor={theme.colors.primary}
            style={styles.input}
            value={email}
          />
        </View>
        <Button title={loading ? "Signing in..." : "Sign in"} disabled={loading} onPress={signIn} />
        <Text style={styles.muted}>
          AI-generated code can be incorrect. AgentDock keeps review and approval in the loop before changes move forward.
        </Text>
      </Card>
    </View>
  );
}
