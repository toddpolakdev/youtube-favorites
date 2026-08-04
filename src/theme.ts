import type { DefaultTheme } from "styled-components";

/**
 * Two houses, same cinema. Light is the daytime lobby; dark is the
 * auditorium with the lights down. Both share the brass/velvet accents so the
 * theater view never looks bolted on.
 */

export const lightTheme: DefaultTheme = {
  background: "#efe9df",
  cardBg: "#fbf8f3",
  text: "#241d18",
  buttonBg: "#8d4d4d",
  buttonHover: "#540e0e",
  muted: "#7a6b5e",
  border: "rgba(36, 29, 24, 0.12)",
  accent: "#b8860b",
  accentSoft: "rgba(184, 134, 11, 0.16)",
  velvet: "#6a1322",
  glow: "rgba(184, 134, 11, 0.28)",
};

export const darkTheme: DefaultTheme = {
  background: "#0a0b10",
  cardBg: "#14161d",
  text: "#ece7de",
  buttonBg: "#8d4d4d",
  buttonHover: "#b8323a",
  muted: "#8b8579",
  border: "rgba(236, 231, 222, 0.1)",
  accent: "#e0b155",
  accentSoft: "rgba(224, 177, 85, 0.14)",
  velvet: "#6a1322",
  glow: "rgba(224, 177, 85, 0.22)",
};
