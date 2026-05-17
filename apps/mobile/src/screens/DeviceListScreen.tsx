import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";
import { Button, Card, useAgentDockTheme } from "@agentdock/ui";
import type { Device } from "@agentdock/shared";
import type { RootStackParamList } from "../../App";
import { StatusPill } from "../components/StatusPill";
import { api } from "../services/api";
import { useScreenStyles } from "./screenStyles";

type Props = NativeStackScreenProps<RootStackParamList, "Devices">;

export function DeviceListScreen({ navigation }: Props) {
  const styles = useScreenStyles();
  const { theme } = useAgentDockTheme();
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    try {
      setLoading(true);
      setDevices(await api.devices());
    } catch (error) {
      Alert.alert("Could not load devices", error instanceof Error ? error.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Workspace access</Text>
        <Text style={styles.title}>Connected Devices</Text>
        <Text style={styles.subtitle}>Review trusted phones and desktop bridges that can participate in AgentDock sessions.</Text>
      </View>
      <View style={styles.actionGrid}>
        <Button title="Pair desktop" onPress={() => navigation.navigate("Pairing")} />
        <Button title="Open projects" variant="secondary" onPress={() => navigation.navigate("Projects")} />
        <Button title="Approvals" variant="secondary" onPress={() => navigation.navigate("Approvals")} />
        <Button title="Notifications" variant="secondary" onPress={() => navigation.navigate("Notifications")} />
        <Button title="Settings" variant="ghost" onPress={() => navigation.navigate("Settings")} />
      </View>
      {loading ? <ActivityIndicator color={theme.colors.primary} /> : null}
      {!loading && devices.length === 0 ? (
        <Card>
          <Text style={styles.cardTitle}>No devices registered</Text>
          <Text style={styles.muted}>Pair your desktop bridge to see trusted devices here.</Text>
        </Card>
      ) : null}
      {devices.map((device) => (
        <Card key={device.id}>
          <View style={styles.sectionHeader}>
            <View style={styles.stack}>
              <Text style={styles.cardTitle}>{device.name}</Text>
              <Text style={styles.cardMeta}>
                {device.type} | {device.platform}
              </Text>
            </View>
            <StatusPill label={device.online ? "Online" : "Offline"} tone={device.online ? "success" : "neutral"} />
          </View>
          <Text style={styles.muted}>
            {device.trusted ? "Trusted device" : "Pending trust"}{device.lastSeenAt ? ` | Last seen ${new Date(device.lastSeenAt).toLocaleString()}` : ""}
          </Text>
        </Card>
      ))}
    </ScrollView>
  );
}
