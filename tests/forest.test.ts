import { createPinia } from "pinia";
import { expect, it } from "vitest";
import { useForestStore } from "../src/presentation/webview/stores/forest";

it("restaura dos habitantes sin seleccionar ni animar ninguno", () => {
  const forest = useForestStore(createPinia());
  const residents = [
    { id: "one", species: "charizard" },
    { id: "two", species: "pikachu" },
  ];
  forest.receive({ type: "initialized", scene: "forest", residents });
  expect(forest.residents).toEqual(residents);
  expect(forest.selectedId).toBeNull();
  expect(forest.evolvingId).toBeNull();
});

it("inicia un efecto solo para el habitante confirmado", () => {
  const forest = useForestStore(createPinia());
  forest.receive({
    type: "initialized",
    scene: "forest",
    residents: [
      { id: "one", species: "charmander" },
      { id: "two", species: "eevee" },
    ],
  });
  forest.selectedId = "one";
  expect(forest.requestEvolution("current", "charmeleon")).toMatchObject({
    id: "one",
    target: "charmeleon",
  });
  expect(forest.requestEvolution("duplicate", "charmeleon")).toBeUndefined();
  const residents = [
    { id: "one", species: "charmeleon" },
    { id: "two", species: "eevee" },
  ];
  forest.selectedId = "two";
  forest.receive({
    type: "habitatResult",
    scene: "forest",
    requestId: "previous",
    status: "committed",
    residents,
  });
  expect(forest.evolvingId).toBeNull();
  forest.receive({
    type: "habitatResult",
    scene: "forest",
    requestId: "current",
    status: "committed",
    residents,
  });
  expect(forest.evolvingId).toBe("one");
  expect(forest.selected?.species).toBe("eevee");
  expect(forest.busy).toBe(true);
});
