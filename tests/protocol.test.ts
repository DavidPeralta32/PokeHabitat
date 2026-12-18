import { expect, it } from "vitest";
import { isHostMessage, isViewMessage } from "../src/shared/protocol";

const residents = [
  { id: "starter", species: "charmander" },
  { id: "guest", species: "pikachu" },
];
it("valida inicialización, selección, retiro y evolución", () => {
  expect(isViewMessage({ type: "ready" })).toBe(true);
  expect(isHostMessage({ type: "ready" })).toBe(false);
  expect(
    isHostMessage({ type: "initialized", scene: "forest", residents }),
  ).toBe(true);
  expect(
    isViewMessage({ type: "addResident", requestId: "1", species: "pikachu" }),
  ).toBe(true);
  expect(
    isViewMessage({ type: "removeResident", requestId: "2", id: "guest" }),
  ).toBe(true);
  expect(
    isViewMessage({
      type: "evolve",
      requestId: "3",
      id: "starter",
      expected: "charmander",
      target: "charmeleon",
    }),
  ).toBe(true);
  expect(
    isHostMessage({
      type: "habitatResult",
      scene: "forest",
      requestId: "3",
      residents,
      status: "committed",
    }),
  ).toBe(true);
});

it.each([
  null,
  "ready",
  { type: "removeResident", requestId: "2", id: "../guest" },
  { type: "addResident", requestId: "1", species: "https://example.org" },
  {
    type: "evolve",
    requestId: "3",
    expected: "charmander",
    target: "charmeleon",
  },
])("rechaza una solicitud inválida: %j", (message) => {
  expect(isViewMessage(message)).toBe(false);
});

it.each([
  {
    type: "initialized",
    scene: "forest",
    residents: [
      { id: "guest", species: "pikachu" },
      { id: "guest", species: "eevee" },
    ],
  },
  {
    type: "initialized",
    scene: "forest",
    residents: [{ id: "guest", species: "../pikachu" }],
  },
  {
    type: "habitatResult",
    scene: "forest",
    requestId: "1",
    residents,
    status: "unknown",
  },
])("rechaza una respuesta inválida: %j", (message) => {
  expect(isHostMessage(message)).toBe(false);
});
