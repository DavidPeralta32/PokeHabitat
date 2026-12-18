export const sceneNames = { forest: "Bosque", meadow: "Pradera" } as const;
export type SceneKind = keyof typeof sceneNames;

export interface ResidentPreferences {
  nickname: string;
  size: number;
  speed: number;
  shiny?: boolean;
}

export const defaultPreferences: Readonly<ResidentPreferences> = {
  nickname: "",
  size: 1,
  speed: 1,
  shiny: false,
};

export const preferenceLimits = {
  nickname: 24,
  size: { min: 0.65, max: 1.2 },
  speed: { min: 0.5, max: 1.75 },
} as const;

export function isSceneKind(value: unknown): value is SceneKind {
  return typeof value === "string" && Object.hasOwn(sceneNames, value);
}

export function isResidentPreferences(
  value: unknown,
): value is ResidentPreferences {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { nickname, size, speed, shiny } = value as Record<string, unknown>;
  return (
    typeof nickname === "string" &&
    nickname === nickname.trim() &&
    nickname.length <= preferenceLimits.nickname &&
    !/\p{Cc}/u.test(nickname) &&
    typeof size === "number" &&
    size >= preferenceLimits.size.min &&
    size <= preferenceLimits.size.max &&
    (shiny === undefined || typeof shiny === "boolean") &&
    typeof speed === "number" &&
    speed >= preferenceLimits.speed.min &&
    speed <= preferenceLimits.speed.max
  );
}
