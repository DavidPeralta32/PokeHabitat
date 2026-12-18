import { isHabitatStatus, type HabitatStatus } from "../application/habitat";
import {
  isMediaKind,
  type MediaKind,
  type ResidentMedia,
} from "../domain/habitat/media";
import {
  isPokedexEntry,
  isPokedexQuery,
  type PokedexResult,
} from "../domain/catalog/pokedexEntry";
import {
  isResidentPreferences,
  isSceneKind,
  type ResidentPreferences,
  type SceneKind,
} from "../domain/habitat/preferences";
import {
  isResidentId,
  isResidentList,
  type Resident,
} from "../domain/habitat/resident";
import {
  isEvolutionTargetList,
  type EvolutionChoices,
} from "../domain/habitat/evolutionChoices";

export type HabitatRequest =
  | { type: "addResident"; requestId: string; species: string }
  | { type: "removeResident"; requestId: string; id: string }
  | {
      type: "updatePreferences";
      requestId: string;
      id: string;
      preferences: ResidentPreferences;
    }
  | { type: "selectScene"; requestId: string; scene: SceneKind }
  | {
      type: "evolve";
      requestId: string;
      id: string;
      expected: string;
      target: string;
    };

export type ViewMessage =
  | { type: "ready" }
  | { type: "importMedia"; id: string; kind: MediaKind }
  | { type: "pokedexLookup"; requestId: string; query: string }
  | { type: "evolutionLookup"; requestId: string; species: string }
  | HabitatRequest;

export type HabitatHostMessage =
  | { type: "initialized"; residents: Resident[]; scene: SceneKind }
  | {
      type: "habitatResult";
      requestId: string;
      status: HabitatStatus;
      residents: Resident[];
      scene: SceneKind;
    };

export type HostMessage =
  | HabitatHostMessage
  | { type: "mediaState"; entries: ResidentMedia[] }
  | { type: "pokedexResult"; requestId: string; result: PokedexResult }
  | {
      type: "evolutionOptions";
      requestId: string;
      species: string;
      choices: EvolutionChoices;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isRequestId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 64;
}

function isLocalMediaUrl(value: unknown): boolean {
  return (
    value === undefined ||
    (typeof value === "string" &&
      value.length <= 2048 &&
      /^https:\/\/[a-z0-9.-]+\//i.test(value))
  );
}

function isMediaState(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length <= 8 &&
    value.every(
      (entry: unknown) =>
        isRecord(entry) &&
        isPokedexQuery(entry.species) &&
        isLocalMediaUrl(entry.sprite) &&
        isLocalMediaUrl(entry.shinySprite) &&
        isLocalMediaUrl(entry.cry),
    )
  );
}

/** Valida las solicitudes del panel antes de pasar al caso de uso. */
export function isViewMessage(value: unknown): value is ViewMessage {
  return (
    isRecord(value) &&
    (value.type === "ready" ||
      (value.type === "importMedia" &&
        isResidentId(value.id) &&
        isMediaKind(value.kind)) ||
      (value.type === "pokedexLookup" &&
        isRequestId(value.requestId) &&
        isPokedexQuery(value.query)) ||
      (value.type === "addResident" &&
        isRequestId(value.requestId) &&
        isPokedexQuery(value.species)) ||
      (value.type === "removeResident" &&
        isRequestId(value.requestId) &&
        isResidentId(value.id)) ||
      (value.type === "updatePreferences" &&
        isRequestId(value.requestId) &&
        isResidentId(value.id) &&
        isResidentPreferences(value.preferences)) ||
      (value.type === "selectScene" &&
        isRequestId(value.requestId) &&
        isSceneKind(value.scene)) ||
      (value.type === "evolutionLookup" &&
        isRequestId(value.requestId) &&
        isPokedexQuery(value.species)) ||
      (value.type === "evolve" &&
        isRequestId(value.requestId) &&
        isResidentId(value.id) &&
        isPokedexQuery(value.expected) &&
        isPokedexQuery(value.target)))
  );
}

/** Valida el estado y las respuestas recibidas del host. */
export function isHostMessage(value: unknown): value is HostMessage {
  return (
    isRecord(value) &&
    ((value.type === "mediaState" && isMediaState(value.entries)) ||
      (value.type === "evolutionOptions" &&
        isRequestId(value.requestId) &&
        isPokedexQuery(value.species) &&
        isRecord(value.choices) &&
        (value.choices.status === "unavailable" ||
          (value.choices.status === "available" &&
            isEvolutionTargetList(value.choices.targets)))) ||
      (value.type === "pokedexResult" &&
        isRequestId(value.requestId) &&
        isRecord(value.result) &&
        (value.result.status === "missing" ||
          value.result.status === "unavailable" ||
          (value.result.status === "found" &&
            isPokedexEntry(value.result.entry) &&
            typeof value.result.fromCache === "boolean"))) ||
      (isSceneKind(value.scene) &&
        isResidentList(value.residents) &&
        (value.type === "initialized" ||
          (value.type === "habitatResult" &&
            isRequestId(value.requestId) &&
            isHabitatStatus(value.status)))))
  );
}
