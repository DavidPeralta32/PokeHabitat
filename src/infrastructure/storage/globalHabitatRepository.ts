import type { Memento } from "vscode";
import type { HabitatRepository } from "../../application/habitat";
import { isSceneKind } from "../../domain/habitat/preferences";
import { isResidentList } from "../../domain/habitat/resident";
import { isSpecies } from "../../domain/habitat/species";

const habitatKey = "habitat";

/** Lee la especie de la versión 1 y conserva su identidad al guardar la lista. */
export function createGlobalHabitatRepository(
  state: Pick<Memento, "update"> & { get(key: string): unknown },
): HabitatRepository {
  return {
    load() {
      const saved = state.get(habitatKey);
      if (saved && typeof saved === "object" && "version" in saved) {
        if (
          saved.version === 2 &&
          "residents" in saved &&
          isResidentList(saved.residents)
        ) {
          return {
            scene:
              "scene" in saved && isSceneKind(saved.scene)
                ? saved.scene
                : "forest",
            residents: saved.residents,
          };
        }
        if (
          saved.version === 1 &&
          "species" in saved &&
          isSpecies(saved.species)
        ) {
          return {
            scene: "forest",
            residents: [{ id: "starter", species: saved.species }],
          };
        }
      }
      return {
        scene: "forest",
        residents: [{ id: "starter", species: "charmander" }],
      };
    },

    save(snapshot) {
      return state.update(habitatKey, { version: 2, ...snapshot });
    },
  };
}
