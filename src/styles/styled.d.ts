// styled.d.ts
import "styled-components";

declare module "styled-components" {
  export interface DefaultTheme {
    background: string;
    cardBg: string;
    text: string;
    buttonBg: string;
    buttonHover: string;
    /* cinema palette */
    muted: string;
    border: string;
    accent: string;
    accentSoft: string;
    velvet: string;
    glow: string;
  }
}
