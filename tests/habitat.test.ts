import { expect, it, vi } from "vitest";
import { createHabitat } from "../src/application/habitat";
import {
  residentLimit,
  type HabitatSnapshot,
} from "../src/domain/habitat/resident";
import { createGlobalHabitatRepository } from "../src/infrastructure/storage/globalHabitatRepository";

function memory(initial?: unknown) {
  const data = new Map<string, unknown>([["habitat", initial]]);
  const repository = createGlobalHabitatRepository({
    get: (key) => data.get(key),
    update: async (key, value) => {
      data.set(key, value);
    },
  });
  return { data, repository };
}

it("migra al habitante evolucionado al agregar otro y restaura ambos", async () => {
  const { data, repository } = memory({ version: 1, species: "charmeleon" });
  const open = () => createHabitat(repository, () => "second");
  const habitat = open();
  expect(await habitat.add("pikachu")).toBe("committed");
  expect(await habitat.evolve("starter", "charmeleon", "charizard")).toBe(
    "committed",
  );
  const residents = [
    { id: "starter", species: "charizard" },
    { id: "second", species: "pikachu" },
  ];
  expect((await open().currentSnapshot()).residents).toEqual(residents);
  expect(data.get("habitat")).toEqual({
    version: 2,
    scene: "forest",
    residents,
  });
  expect(await open().remove("second")).toBe("committed");
  expect((await open().currentSnapshot()).residents).toEqual([residents[0]]);
});

it("permite dos habitantes de la misma especie con identidades distintas", async () => {
  const { repository } = memory();
  const habitat = createHabitat(repository, () => "second");
  await habitat.add("charmander");
  expect(await habitat.evolve("second", "charmander", "charmeleon")).toBe(
    "committed",
  );
  expect((await habitat.currentSnapshot()).residents).toEqual([
    { id: "starter", species: "charmander" },
    { id: "second", species: "charmeleon" },
  ]);
});

it("rechaza una transición desactualizada, saltos y un bosque lleno", async () => {
  const save = vi.fn(async (_snapshot: HabitatSnapshot) => {});
  const full = Array.from({ length: residentLimit }, (_, index) => ({
    id: String(index),
    species: "charmander",
  }));
  const habitat = createHabitat(
    { load: () => ({ scene: "forest", residents: full }), save },
    () => "other",
  );
  expect(await habitat.add("pikachu")).toBe("full");
  expect(await habitat.evolve("0", "charmander", "charizard")).toBe("invalid");
  expect(await habitat.evolve("0", "charmeleon", "charizard")).toBe("stale");
  expect(await habitat.remove("absent")).toBe("stale");
  expect(save).not.toHaveBeenCalled();
});

it("mantiene una sola escritura y espera a que se confirme para restaurar", async () => {
  const { promise, resolve } = Promise.withResolvers<void>();
  const save = vi.fn(() => promise);
  const habitat = createHabitat(
    {
      load: () => ({
        scene: "forest",
        residents: [{ id: "starter", species: "charmander" }],
      }),
      save,
    },
    () => "second",
  );
  const first = habitat.evolve("starter", "charmander", "charmeleon");
  expect(await habitat.add("pikachu")).toBe("busy");
  const restored = habitat.currentSnapshot();
  const loaded = vi.fn();
  void restored.then(loaded);
  expect(loaded).not.toHaveBeenCalled();
  resolve();
  expect(await first).toBe("committed");
  expect((await restored).residents).toEqual([
    { id: "starter", species: "charmeleon" },
  ]);
  expect(save).toHaveBeenCalledTimes(1);
});

it("conserva la lista si falla el guardado y permite reintentar", async () => {
  const original = [{ id: "starter", species: "charizard" }];
  const save = vi
    .fn<(snapshot: HabitatSnapshot) => Promise<void>>()
    .mockRejectedValueOnce(new Error("escritura fallida"))
    .mockResolvedValueOnce(undefined);
  const habitat = createHabitat(
    { load: () => ({ scene: "forest", residents: original }), save },
    () => "second",
  );
  expect(await habitat.remove("starter")).toBe("saveFailed");
  expect((await habitat.currentSnapshot()).residents).toEqual(original);
  expect(await habitat.remove("starter")).toBe("committed");
  expect((await habitat.currentSnapshot()).residents).toEqual([]);
});

it("distingue una lista vacía válida de una instantánea inválida", () => {
  expect(
    memory({ version: 2, residents: [] }).repository.load().residents,
  ).toEqual([]);
  expect(
    memory({
      version: 2,
      residents: [
        { id: "repeat", species: "pikachu" },
        { id: "repeat", species: "eevee" },
      ],
    }).repository.load().residents,
  ).toEqual([{ id: "starter", species: "charmander" }]);
});
