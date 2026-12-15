export type OrbVisualState =
  | "idle"
  | "listening"
  | "planning"
  | "awaiting_approval"
  | "executing"
  | "error";

export interface OrbPosition {
  x: number;
  y: number;
}

export interface OrbWindowBridge {
  isDesktop(): boolean;
  loadPosition(): Promise<OrbPosition | null>;
  savePosition(pos: OrbPosition): Promise<void>;
  setExpandedWindow(expanded: boolean): Promise<void>;
  startDragging(): Promise<void>;
  getCurrentPosition(): Promise<OrbPosition | null>;
  setPosition(pos: OrbPosition): Promise<void>;
  hideToTray(): Promise<void>;
  quitApp(): Promise<void>;
}

export const COLLAPSED_WINDOW_SIZE = { width: 92, height: 92 } as const;
export const EXPANDED_WINDOW_SIZE = { width: 420, height: 600 } as const;
export const DRAG_THRESHOLD_PX = 4;
export const KEYBOARD_NUDGE_PX = 20;

/**
 * Clamps an orb coordinate to keep it within safe desktop bounds.
 */
export function clampOrbPosition(
  pos: OrbPosition,
  bounds: { minX?: number; minY?: number; maxX: number; maxY: number },
): OrbPosition {
  const minX = bounds.minX ?? 0;
  const minY = bounds.minY ?? 0;
  const x = Math.round(Math.max(minX, Math.min(pos.x, bounds.maxX)));
  const y = Math.round(Math.max(minY, Math.min(pos.y, bounds.maxY)));
  return { x, y };
}

/**
 * Nudges orb position by keyboard arrow deltas while respecting screen bounds.
 */
export function nudgeOrbPosition(
  current: OrbPosition,
  key: string,
  step = KEYBOARD_NUDGE_PX,
): OrbPosition | null {
  switch (key) {
    case "ArrowLeft":
      return { x: current.x - step, y: current.y };
    case "ArrowRight":
      return { x: current.x + step, y: current.y };
    case "ArrowUp":
      return { x: current.x, y: current.y - step };
    case "ArrowDown":
      return { x: current.x, y: current.y + step };
    default:
      return null;
  }
}

/**
 * Determines whether pointer displacement exceeds the click-vs-drag threshold.
 */
export function exceededDragThreshold(
  startX: number,
  startY: number,
  currentX: number,
  currentY: number,
): boolean {
  const dx = currentX - startX;
  const dy = currentY - startY;
  return Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
}
