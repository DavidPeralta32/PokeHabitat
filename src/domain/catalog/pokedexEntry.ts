export interface PokedexEntry {
  id: number;
  name: string;
  types: string[];
  height: number;
  weight: number;
}

export type PokedexResult =
  | { status: "found"; entry: PokedexEntry; fromCache: boolean }
  | { status: "missing" | "unavailable" };

const catalogName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isPokedexQuery(value: unknown): value is string {
  return (
    typeof value === "string" && value.length <= 64 && catalogName.test(value)
  );
}

/** Normaliza un nombre de PokéAPI o un número precedido de «#». */
export function normalizePokedexQuery(value: string): string | undefined {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/^#(?=\s*\d)/, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/^0+(?=\d+$)/, "");
  return isPokedexQuery(normalized) ? normalized : undefined;
}

/** Comprueba la ficha reducida que se intercambia con la Webview. */
export function isPokedexEntry(value: unknown): value is PokedexEntry {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "number" &&
    Number.isSafeInteger(record.id) &&
    record.id > 0 &&
    isPokedexQuery(record.name) &&
    Array.isArray(record.types) &&
    record.types.length > 0 &&
    record.types.length <= 3 &&
    record.types.every(isPokedexQuery) &&
    typeof record.height === "number" &&
    Number.isFinite(record.height) &&
    record.height >= 0 &&
    typeof record.weight === "number" &&
    Number.isFinite(record.weight) &&
    record.weight >= 0
  );
}
