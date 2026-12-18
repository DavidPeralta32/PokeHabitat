import { expect, it } from "vitest";
import { createHabitat } from "../src/application/habitat";
import { createGlobalHabitatRepository } from "../src/infrastructure/storage/globalHabitatRepository";
import { isViewMessage } from "../src/shared/protocol";

const original = [
  { id: "starter", species: "charmeleon" },
  { id: "guest", species: "pikachu" },
];
const preferences = { nickname: "Nube", size: 1.15, speed: 1.5 };

it("recupera una partida sin preferencias y restaura el escenario y los ajustes por habitante", async () => {
  let stored: unknown = { version: 2, residents: original };
  const open = () =>
    createHabitat(
      createGlobalHabitatRepository({
        get: () => stored,
        update: async (_key, value) => {
          stored = value;
        },
      }),
      () => "new",
    );
  expect(await open().currentSnapshot()).toEqual({
    scene: "forest",
    residents: original,
  });

  const habitat = open();
  expect(await habitat.updatePreferences("guest", preferences)).toBe(
    "committed",
  );
  expect(await habitat.selectScene("meadow")).toBe("committed");
  expect(await habitat.evolve("starter", "charmeleon", "charizard")).toBe(
    "committed",
  );

  expect(await open().currentSnapshot()).toEqual({
    scene: "meadow",
    residents: [
      { id: "starter", species: "charizard" },
      { ...original[1], preferences },
    ],
  });
});

it("recupera el escenario previo si falla la escritura", async () => {
  const habitat = createHabitat(
    {
      load: () => ({ scene: "forest", residents: original }),
      save: async () => {
        throw new Error("escritura fallida");
      },
    },
    () => "new",
  );
  expect(await habitat.selectScene("meadow")).toBe("saveFailed");
  expect((await habitat.currentSnapshot()).scene).toBe("forest");
});

it("valida escena, apodo y ajustes en el protocolo", () => {
  expect(
    isViewMessage({ type: "selectScene", requestId: "1", scene: "meadow" }),
  ).toBe(true);
  expect(
    isViewMessage({ type: "selectScene", requestId: "1", scene: "unknown" }),
  ).toBe(false);
  expect(
    isViewMessage({
      type: "updatePreferences",
      requestId: "1",
      id: "guest",
      preferences,
    }),
  ).toBe(true);
  for (const invalid of [
    { ...preferences, size: 4 },
    { ...preferences, speed: NaN },
    { ...preferences, nickname: "a\nb" },
  ]) {
    expect(
      isViewMessage({
        type: "updatePreferences",
        requestId: "1",
        id: "guest",
        preferences: invalid,
      }),
    ).toBe(false);
  }
});
