import type { ReactNode } from "react";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { useAgentDockTheme } from "./theme.js";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type ButtonProps = {
  disabled?: boolean;
  icon?: ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  title: string;
  variant?: ButtonVariant;
};

export function Button({
  title,
  onPress,
  disabled = false,
  icon,
  style,
  textStyle,
  variant = "primary"
}: ButtonProps) {
  const { theme } = useAgentDockTheme();
  const colors = theme.colors;
  const isPrimary = variant === "primary";
  const isDanger = variant === "danger";
  const isGhost = variant === "ghost";
  const backgroundColor = isPrimary
    ? colors.primary
    : isDanger
      ? colors.dangerSoft
      : isGhost
        ? "transparent"
        : colors.surfaceElevated;
  const borderColor = isPrimary
    ? colors.primary
    : isDanger
      ? colors.danger
      : isGhost
        ? "transparent"
        : colors.borderStrong;
  const textColor = isPrimary ? colors.textInverse : isDanger ? colors.danger : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor,
          borderColor,
          borderRadius: theme.radius.md
        },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style
      ]}
    >
      {icon}
      <Text style={[styles.text, { color: textColor }, textStyle]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    alignSelf: "stretch",
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 42,
    minWidth: 0,
    paddingHorizontal: 14
  },
  disabled: {
    opacity: 0.5
  },
  pressed: {
    opacity: 0.85
  },
  text: {
    fontSize: 15,
    fontWeight: "700"
  }
});
