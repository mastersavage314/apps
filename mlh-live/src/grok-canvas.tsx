/**
 * Stand-in for the canvas runtime's "grok/canvas" module.
 * Hooks and types come from React. useGrokTheme returns the dark system-face
 * theme the canvas host uses when it is not embedding its own font: the app
 * only reads font.family and font.mono.
 */
export {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
export type { ChangeEvent, CSSProperties, ReactNode } from "react";

export function useGrokTheme() {
  return {
    kind: "dark" as const,
    font: {
      family:
        'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      mono: 'ui-monospace, "SFMono-Regular", "Cascadia Mono", "Segoe UI Mono", Menlo, Consolas, monospace',
    },
  };
}
