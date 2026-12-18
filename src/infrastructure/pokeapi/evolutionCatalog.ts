import type { Memento } from "vscode";
import { isPokedexQuery } from "../../domain/catalog/pokedexEntry";
import {
  isEvolutionTargetList,
  type EvolutionChoices,
} from "../../domain/habitat/evolutionChoices";

const baseUrl = "https://pokeapi.co/api/v2/";
const cacheKey = "evolutions.v1";
const maxEntries = 48;
const maxAge = 7 * 24 * 60 * 60 * 1000;
const unavailable = { status: "unavailable" } as const;

interface CachedChoices {
  species: string;
  savedAt: number;
  targets: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isCached(value: unknown): value is CachedChoices {
  return (
    isRecord(value) &&
    isPokedexQuery(value.species) &&
    typeof value.savedAt === "number" &&
    Number.isFinite(value.savedAt) &&
    isEvolutionTargetList(value.targets)
  );
}

/** Extrae solo hijos directos del nodo correspondiente a la especie. */
export function readDirectTargets(
  payload: unknown,
  species: string,
): string[] | undefined {
  if (!isRecord(payload)) {
    return;
  }
  const stack = [payload.chain];
  for (let visited = 0; stack.length && visited < 128; visited += 1) {
    const node = stack.pop();
    if (
      !isRecord(node) ||
      !isRecord(node.species) ||
      !Array.isArray(node.evolves_to)
    ) {
      return;
    }
    if (node.species.name === species) {
      const targets: unknown[] = node.evolves_to.map((child: unknown) =>
        isRecord(child) && isRecord(child.species)
          ? child.species.name
          : undefined,
      );
      const unique = [...new Set(targets)];
      return isEvolutionTargetList(unique) ? unique : undefined;
    }
    if (node.evolves_to.length > 16) {
      return;
    }
    stack.push(...node.evolves_to);
  }
}

/** Consulta cadenas con un origen fijo y guarda una caché de destinos por especie. */
export function createEvolutionCatalog(
  storage: Pick<Memento, "update"> & { get(key: string): unknown },
  fetchResource: typeof fetch = fetch,
  now: () => number = Date.now,
) {
  const stored = storage.get(cacheKey);
  let entries = Array.isArray(stored)
    ? stored.filter(isCached).slice(0, maxEntries)
    : [];
  const pending = new Map<string, Promise<EvolutionChoices>>();

  async function read(endpoint: string, signal: AbortSignal): Promise<unknown> {
    const response = await fetchResource(baseUrl + endpoint, {
      signal,
      redirect: "error",
    });
    if (response.status === 404) {
      return null;
    }
    if (!response.ok) {
      throw new Error("PokéAPI no respondió correctamente");
    }
    return response.json();
  }

  async function fetchChoices(
    name: string,
    lifetime: AbortSignal,
  ): Promise<EvolutionChoices> {
    const cached = entries.find((item) => item.species === name);
    if (cached && now() - cached.savedAt < maxAge) {
      return { status: "available", targets: cached.targets };
    }

    try {
      const signal = AbortSignal.any([lifetime, AbortSignal.timeout(8000)]);
      let species = await read("pokemon-species/" + name + "/", signal);
      if (species === null) {
        const pokemon = await read("pokemon/" + name + "/", signal);
        const canonical =
          isRecord(pokemon) && isRecord(pokemon.species)
            ? pokemon.species.name
            : undefined;
        if (isPokedexQuery(canonical) && canonical !== name) {
          species = await read("pokemon-species/" + canonical + "/", signal);
        }
      }
      if (
        !isRecord(species) ||
        !isRecord(species.evolution_chain) ||
        !isPokedexQuery(species.name)
      ) {
        throw new Error("Especie sin cadena válida");
      }
      const url = species.evolution_chain.url;
      const id =
        typeof url === "string"
          ? /^https:\/\/pokeapi\.co\/api\/v2\/evolution-chain\/(\d{1,9})\/?$/.exec(
              url,
            )?.[1]
          : undefined;
      if (!id) {
        throw new Error("Cadena sin identificador válido");
      }
      const targets = readDirectTargets(
        await read("evolution-chain/" + id + "/", signal),
        species.name,
      );
      if (!targets) {
        throw new Error("Cadena de evolución inválida");
      }

      entries = [
        { species: name, savedAt: now(), targets },
        ...entries.filter((item) => item.species !== name),
      ].slice(0, maxEntries);
      try {
        await storage.update(cacheKey, entries);
      } catch {
        // El resultado válido queda disponible durante la sesión.
      }
      return { status: "available", targets };
    } catch {
      return cached
        ? { status: "available", targets: cached.targets }
        : unavailable;
    }
  }

  return (name: string, signal: AbortSignal): Promise<EvolutionChoices> => {
    if (!isPokedexQuery(name) || signal.aborted) {
      return Promise.resolve(unavailable);
    }
    const current = pending.get(name);
    if (current) {
      return current;
    }
    const result = fetchChoices(name, signal).finally(() =>
      pending.delete(name),
    );
    pending.set(name, result);
    return result;
  };
}
