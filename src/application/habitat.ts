import {
  isResidentPreferences,
  isSceneKind,
  type ResidentPreferences,
  type SceneKind,
} from "../domain/habitat/preferences";
import {
  residentLimit,
  type HabitatSnapshot,
} from "../domain/habitat/resident";
import type { EvolutionChoices } from "../domain/habitat/evolutionChoices";
import { getNextSpecies, isSpecies } from "../domain/habitat/species";

export interface HabitatRepository {
  load(): HabitatSnapshot;
  save(snapshot: HabitatSnapshot): PromiseLike<void>;
}

const habitatStatuses = {
  committed: true,
  stale: true,
  invalid: true,
  busy: true,
  saveFailed: true,
  full: true,
  evolutionUnavailable: true,
} as const;

export type HabitatStatus = keyof typeof habitatStatuses;

export function isHabitatStatus(value: unknown): value is HabitatStatus {
  return typeof value === "string" && Object.hasOwn(habitatStatuses, value);
}

/** Coordina la lista confirmada y evita superponer escrituras del mismo host. */
export function createHabitat(
  repository: HabitatRepository,
  createId: () => string,
  lookupEvolutions: (
    species: string,
    signal: AbortSignal,
  ) => Promise<EvolutionChoices> = async () => ({ status: "unavailable" }),
) {
  let snapshot = repository.load();
  let saving: Promise<HabitatStatus> | undefined;

  async function getEvolutionOptions(
    species: string,
    signal: AbortSignal,
  ): Promise<EvolutionChoices> {
    if (isSpecies(species)) {
      const target = getNextSpecies(species);
      return { status: "available", targets: target ? [target] : [] };
    }
    return lookupEvolutions(species, signal);
  }

  async function change(
    update: (
      current: HabitatSnapshot,
    ) =>
      | HabitatSnapshot
      | HabitatStatus
      | Promise<HabitatSnapshot | HabitatStatus>,
  ): Promise<HabitatStatus> {
    if (saving) {
      return "busy";
    }

    saving = Promise.resolve().then(async () => {
      const next = await update(snapshot);
      if (typeof next === "string") {
        return next;
      }
      try {
        await repository.save(next);
        snapshot = next;
        return "committed";
      } catch {
        return "saveFailed";
      }
    });
    try {
      return await saving;
    } finally {
      saving = undefined;
    }
  }

  return {
    getEvolutionOptions,

    async currentSnapshot(): Promise<HabitatSnapshot> {
      await saving;
      return snapshot;
    },

    add(species: string): Promise<HabitatStatus> {
      return change((current) =>
        current.residents.length >= residentLimit
          ? "full"
          : {
              ...current,
              residents: [...current.residents, { id: createId(), species }],
            },
      );
    },

    remove(id: string): Promise<HabitatStatus> {
      return change((current) => {
        const next = current.residents.filter((resident) => resident.id !== id);
        return next.length === current.residents.length
          ? "stale"
          : { ...current, residents: next };
      });
    },

    updatePreferences(
      id: string,
      preferences: ResidentPreferences,
    ): Promise<HabitatStatus> {
      return change((current) => {
        if (!isResidentPreferences(preferences)) {
          return "invalid";
        }
        if (!current.residents.some((resident) => resident.id === id)) {
          return "stale";
        }
        return {
          ...current,
          residents: current.residents.map((resident) =>
            resident.id === id ? { ...resident, preferences } : resident,
          ),
        };
      });
    },

    selectScene(scene: SceneKind): Promise<HabitatStatus> {
      return change((current) =>
        isSceneKind(scene) ? { ...current, scene } : "invalid",
      );
    },

    evolve(
      id: string,
      expected: string,
      target: string,
      signal = new AbortController().signal,
    ): Promise<HabitatStatus> {
      return change(async (current) => {
        const resident = current.residents.find((item) => item.id === id);
        if (resident?.species !== expected) {
          return "stale";
        }
        const choices = await getEvolutionOptions(expected, signal);
        if (choices.status === "unavailable") {
          return "evolutionUnavailable";
        }
        if (signal.aborted || !choices.targets.includes(target)) {
          return "invalid";
        }
        return {
          ...current,
          residents: current.residents.map((item) =>
            item.id === id ? { ...item, species: target } : item,
          ),
        };
      });
    },
  };
}
