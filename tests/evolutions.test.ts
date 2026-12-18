import { expect, it, vi } from "vitest";
import { createHabitat } from "../src/application/habitat";
import {
  createEvolutionCatalog,
  readDirectTargets,
} from "../src/infrastructure/pokeapi/evolutionCatalog";

function node(name: string, evolves_to: unknown[] = []) {
  return { species: { name }, evolves_to };
}

const tree = {
  chain: node("eevee", [node("vaporeon"), node("jolteon"), node("flareon")]),
};

it("distingue ramas directas, etapa final y especie ausente", () => {
  expect(readDirectTargets(tree, "eevee")).toEqual([
    "vaporeon",
    "jolteon",
    "flareon",
  ]);
  expect(readDirectTargets(tree, "jolteon")).toEqual([]);
  expect(readDirectTargets(tree, "pikachu")).toBeUndefined();
});

it("resuelve la especie canónica de una variedad y conserva la caché", async () => {
  const memory = new Map<string, unknown>();
  const storage = {
    get: (key: string) => memory.get(key),
    update: async (key: string, value: unknown) => {
      memory.set(key, value);
    },
  };
  const fetchResource = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ species: { name: "eevee" } }))
    .mockResolvedValueOnce(
      Response.json({
        name: "eevee",
        evolution_chain: {
          url: "https://pokeapi.co/api/v2/evolution-chain/67/",
        },
      }),
    )
    .mockResolvedValueOnce(Response.json(tree));
  const signal = new AbortController().signal;
  const lookup = createEvolutionCatalog(storage, fetchResource);
  expect(await lookup("eevee-variety", signal)).toEqual({
    status: "available",
    targets: ["vaporeon", "jolteon", "flareon"],
  });
  expect(
    await createEvolutionCatalog(storage, fetchResource)(
      "eevee-variety",
      signal,
    ),
  ).toMatchObject({ status: "available" });
  expect(fetchResource).toHaveBeenCalledTimes(4);
});

it("el host guarda solo un destino directo y conserva la identidad del habitante", async () => {
  const preferences = { nickname: "Bruma", size: 1, speed: 1 };
  const resident = { id: "starter", species: "eevee", preferences };
  const save = vi.fn(async () => {});
  const habitat = createHabitat(
    { load: () => ({ residents: [resident], scene: "meadow" }), save },
    () => "other",
    async () => ({ status: "available", targets: ["vaporeon", "jolteon"] }),
  );
  expect(await habitat.evolve("starter", "eevee", "pikachu")).toBe("invalid");
  expect(save).not.toHaveBeenCalled();
  expect(await habitat.evolve("starter", "eevee", "jolteon")).toBe("committed");
  expect((await habitat.currentSnapshot()).residents).toEqual([
    { ...resident, species: "jolteon" },
  ]);
});
