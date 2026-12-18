import type { Memento } from "vscode";
import {
  isPokedexEntry,
  isPokedexQuery,
  type PokedexEntry,
  type PokedexResult,
} from "../../domain/catalog/pokedexEntry";

const cacheKey = "pokedex.v1";
const endpoint = "https://pokeapi.co/api/v2/pokemon/";
const freshForMs = 7 * 24 * 60 * 60 * 1000;
const cacheLimit = 48;

interface CachedEntry {
  entry: PokedexEntry;
  savedAt: number;
}

function isCachedEntry(value: unknown): value is CachedEntry {
  return (
    typeof value === "object" &&
    value !== null &&
    "entry" in value &&
    isPokedexEntry(value.entry) &&
    "savedAt" in value &&
    typeof value.savedAt === "number" &&
    Number.isFinite(value.savedAt)
  );
}

function readEntry(value: unknown): PokedexEntry | undefined {
  if (
    typeof value !== "object" ||
    value === null ||
    !("types" in value) ||
    !Array.isArray(value.types)
  ) {
    return;
  }

  const raw = value as Record<string, unknown>;
  const types = value.types.map((item: unknown) => {
    if (typeof item !== "object" || item === null || !("type" in item)) {
      return;
    }
    const type = item.type;
    if (typeof type === "object" && type !== null && "name" in type) {
      return type.name;
    }
  });
  const entry = {
    id: raw.id,
    name: raw.name,
    height: raw.height,
    weight: raw.weight,
    types,
  };
  return isPokedexEntry(entry) ? entry : undefined;
}

/** Consulta fichas reducidas a PokéAPI y conserva una caché acotada por perfil. */
export function createPokedex(
  storage: Pick<Memento, "update"> & { get(key: string): unknown },
  fetchResource: typeof fetch = fetch,
  now: () => number = Date.now,
) {
  const saved = storage.get(cacheKey);
  let entries = Array.isArray(saved)
    ? saved.filter(isCachedEntry).slice(0, cacheLimit)
    : [];
  let active = false;

  return {
    hasEntry(species: string): boolean {
      return entries.some(({ entry }) => entry.name === species);
    },

    async lookup(query: string, signal: AbortSignal): Promise<PokedexResult> {
      if (!isPokedexQuery(query) || signal.aborted) {
        return { status: "unavailable" };
      }

      const cached = entries.find(
        ({ entry }) => entry.name === query || String(entry.id) === query,
      );
      if (cached && now() - cached.savedAt < freshForMs) {
        return { status: "found", entry: cached.entry, fromCache: true };
      }
      if (active) {
        return { status: "unavailable" };
      }

      active = true;
      try {
        const response = await fetchResource(endpoint + query + "/", {
          redirect: "error",
          signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        });
        if (response.status === 404) {
          return { status: "missing" };
        }
        if (!response.ok) {
          throw new Error("PokéAPI no respondió correctamente");
        }

        const json: unknown = await response.json();
        const entry = readEntry(json);
        if (!entry) {
          throw new Error("PokéAPI devolvió una ficha inválida");
        }

        entries = [
          { entry, savedAt: now() },
          ...entries.filter((item) => item.entry.id !== entry.id),
        ].slice(0, cacheLimit);
        try {
          await storage.update(cacheKey, entries);
        } catch {
          // La ficha válida sigue disponible en memoria durante esta sesión.
        }
        return { status: "found", entry, fromCache: false };
      } catch {
        return cached
          ? { status: "found", entry: cached.entry, fromCache: true }
          : { status: "unavailable" };
      } finally {
        active = false;
      }
    },
  };
}
