import { useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { Button, Card, useAgentDockTheme } from "@agentdock/ui";
import { api } from "../services/api";
import { useScreenStyles } from "./screenStyles";

export function PairingScreen() {
  const styles = useScreenStyles();
  const { theme } = useAgentDockTheme();
  const [qrPayload, setQrPayload] = useState("");

  async function pair() {
    try {
      const challenge = JSON.parse(qrPayload) as Record<string, unknown>;
      const response = await api.confirmPairing({
        challengeId: challenge.challengeId,
        mobileDeviceId: "mobile-dev",
        mobileName: "My phone",
        mobilePublicKey: {
          algorithm: "p256",
          encoding: "base64url",
          value: "development-mobile-public-key"
        },
        signedChallenge: `development-signature:${String(challenge.challengeNonce ?? "")}`
      });
      Alert.alert("Paired", `Desktop ${response.desktopDeviceId} is paired.`);
    } catch (error) {
      Alert.alert("Pairing failed", error instanceof Error ? error.message : "Unknown error");
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>One-time trust setup</Text>
        <Text style={styles.title}>Pair Desktop</Text>
        <Text style={styles.subtitle}>
          Connect this phone to the desktop bridge that owns your workspaces, Codex execution, and local approvals.
        </Text>
      </View>
      <Card style={styles.heroCard}>
        <View style={styles.stack}>
          <Text style={styles.label}>Desktop QR payload</Text>
          <TextInput
            multiline
            onChangeText={setQrPayload}
            placeholder="Paste desktop QR payload"
            placeholderTextColor={theme.colors.placeholder}
            selectionColor={theme.colors.primary}
            style={[styles.input, styles.textArea]}
            value={qrPayload}
          />
        </View>
        <Text style={styles.muted}>
          Camera scan support is configured through Expo Camera. Paste mode keeps local development fast while the scan flow is wired in.
        </Text>
        <Button title="Confirm pairing" onPress={pair} />
      </Card>
    </View>
  );
}
