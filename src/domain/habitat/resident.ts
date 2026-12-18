import { isPokedexQuery } from "../catalog/pokedexEntry";
import {
  isResidentPreferences,
  type ResidentPreferences,
  type SceneKind,
} from "./preferences";

export interface Resident {
  id: string;
  species: string;
  preferences?: ResidentPreferences;
}

export interface HabitatSnapshot {
  scene: SceneKind;
  residents: Resident[];
}

export const residentLimit = 8;

export function isResidentId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9-]{1,64}$/.test(value);
}

/** Valida una instantánea acotada con un identificador distinto por habitante. */
export function isResidentList(value: unknown): value is Resident[] {
  if (!Array.isArray(value) || value.length > residentLimit) {
    return false;
  }

  const ids = new Set<string>();
  return value.every((item: unknown) => {
    if (
      !item ||
      typeof item !== "object" ||
      !("id" in item) ||
      !isResidentId(item.id) ||
      !("species" in item) ||
      !isPokedexQuery(item.species) ||
      ("preferences" in item && !isResidentPreferences(item.preferences)) ||
      ids.has(item.id)
    ) {
      return false;
    }
    ids.add(item.id);
    return true;
  });
}

/** Usa el nombre canónico con espacios para especies fuera de la línea inicial. */
export function residentName(species: string): string {
  const name = species.replaceAll("-", " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}
