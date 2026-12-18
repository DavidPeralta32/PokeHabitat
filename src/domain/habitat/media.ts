export type MediaKind = "sprite" | "cry";

export interface ResidentMedia {
  species: string;
  sprite?: string;
  shinySprite?: string;
  cry?: string;
}

export const spriteSheet = {
  frameWidth: 48,
  frameHeight: 48,
  frameCount: 4,
} as const;

export function isMediaKind(value: unknown): value is MediaKind {
  return value === "sprite" || value === "cry";
}
