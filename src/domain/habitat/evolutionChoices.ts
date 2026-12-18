import { isPokedexQuery } from "../catalog/pokedexEntry";

export type EvolutionChoices =
  { status: "available"; targets: string[] } | { status: "unavailable" };

export function isEvolutionTargetList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= 16 &&
    value.every(isPokedexQuery) &&
    new Set(value).size === value.length
  );
}
