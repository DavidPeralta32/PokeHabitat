import { expect, it, vi } from "vitest";
import { normalizePokedexQuery } from "../src/domain/catalog/pokedexEntry";
import { createPokedex } from "../src/infrastructure/pokeapi/pokedex";
import { isHostMessage, isViewMessage } from "../src/shared/protocol";

const payload = {
  id: 4,
  name: "charmander",
  types: [{ type: { name: "fire" } }],
  height: 6,
  weight: 85,
};
const signal = new AbortController().signal;

function memory() {
  const entries = new Map<string, unknown>();
  return {
    get: (key: string) => entries.get(key),
    update: async (key: string, value: unknown) => {
      entries.set(key, value);
    },
  };
}

it("acepta un nombre o número y bloquea rutas arbitrarias", () => {
  expect(normalizePokedexQuery(" #4 ")).toBe("4");
  expect(normalizePokedexQuery(" MR MIME ")).toBe("mr-mime");
  expect(normalizePokedexQuery("../pokemon")).toBeUndefined();
  expect(
    isViewMessage({
      type: "pokedexLookup",
      requestId: "1",
      query: "https://example.org",
    }),
  ).toBe(false);
  expect(
    isHostMessage({
      type: "pokedexResult",
      requestId: "1",
      result: { status: "found", entry: payload },
    }),
  ).toBe(false);
});

it("reutiliza la ficha guardada por nombre y por número al volver a abrir VS Code", async () => {
  const storage = memory();
  const fetchResource = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(payload));
  const first = createPokedex(storage, fetchResource, () => 100);
  expect(await first.lookup("charmander", signal)).toMatchObject({
    status: "found",
    fromCache: false,
    entry: { types: ["fire"] },
  });
  const restored = createPokedex(storage, fetchResource, () => 101);
  expect(await restored.lookup("4", signal)).toMatchObject({
    status: "found",
    fromCache: true,
  });
  expect(fetchResource).toHaveBeenCalledTimes(1);
  expect(fetchResource).toHaveBeenCalledWith(
    "https://pokeapi.co/api/v2/pokemon/charmander/",
    expect.objectContaining({ redirect: "error" }),
  );
});

it("usa una ficha vencida si falla la red y separa 404 de respuesta inválida", async () => {
  const storage = memory();
  const fetchResource = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(payload))
    .mockRejectedValueOnce(new Error("sin red"))
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json({ id: 1 }));
  await createPokedex(storage, fetchResource, () => 0).lookup("4", signal);
  const restored = createPokedex(
    storage,
    fetchResource,
    () => 8 * 24 * 60 * 60 * 1000,
  );
  expect(await restored.lookup("4", signal)).toMatchObject({
    status: "found",
    fromCache: true,
  });
  expect(await restored.lookup("desconocido", signal)).toEqual({
    status: "missing",
  });
  expect(await restored.lookup("1", signal)).toEqual({ status: "unavailable" });
});
