import * as SecureStore from "expo-secure-store";

export async function saveSecureValue(key: string, value: string): Promise<void> {
  await SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
  });
}

export async function getSecureValue(key: string): Promise<string | null> {
  return SecureStore.getItemAsync(key);
}
