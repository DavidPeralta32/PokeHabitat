import { defineStore } from "pinia";
import type { HabitatStatus } from "../../../application/habitat";
import type { SceneKind } from "../../../domain/habitat/preferences";
import { residentLimit, type Resident } from "../../../domain/habitat/resident";
import type {
  HabitatHostMessage,
  HabitatRequest,
} from "../../../shared/protocol";

const errorText: Record<Exclude<HabitatStatus, "committed">, string> = {
  busy: "El hábitat ya se está guardando.",
  invalid:
    "La acción no está disponible. Si estás añadiendo un Pokémon, vuelve a consultar su ficha.",
  stale: "El habitante cambió. Revisa el estado del bosque.",
  saveFailed: "No se pudo guardar el cambio. Puedes intentarlo de nuevo.",
  full: "El bosque está lleno.",
  evolutionUnavailable:
    "No se pudo verificar esa evolución. Puedes intentarlo de nuevo.",
};

interface ForestState {
  residents: Resident[] | null;
  scene: SceneKind;
  selectedId: string | null;
  pending: HabitatRequest | null;
  evolvingId: string | null;
  error: string | null;
}

export const useForestStore = defineStore("forest", {
  state: (): ForestState => ({
    residents: null,
    scene: "forest",
    selectedId: null,
    pending: null,
    evolvingId: null,
    error: null,
  }),

  getters: {
    selected: ({ residents, selectedId }) =>
      residents?.find(({ id }) => id === selectedId),
    busy: ({ pending, evolvingId }) => pending !== null || evolvingId !== null,
    full: ({ residents }) => (residents?.length ?? 0) >= residentLimit,
  },

  actions: {
    start(request: HabitatRequest): HabitatRequest | undefined {
      if (!this.residents || this.busy) {
        return;
      }
      this.pending = request;
      this.error = null;
      return request;
    },

    requestEvolution(
      requestId: string,
      target: string,
    ): HabitatRequest | undefined {
      const current = this.selected;
      if (!current) {
        return;
      }
      return this.start({
        type: "evolve",
        requestId,
        id: current.id,
        expected: current.species,
        target,
      });
    },

    receive(message: HabitatHostMessage): void {
      if (message.type === "initialized") {
        this.residents = message.residents;
        this.scene = message.scene;
        return;
      }

      const request = this.pending;
      if (request?.requestId !== message.requestId) {
        return;
      }

      this.pending = null;
      if (message.status === "committed" && request.type === "evolve") {
        this.evolvingId = request.id;
      }
      if (message.status === "committed" && request.type === "addResident") {
        this.selectedId = message.residents.at(-1)?.id ?? null;
      }
      if (!message.residents.some(({ id }) => id === this.selectedId)) {
        this.selectedId = null;
      }

      this.residents = message.residents;
      this.scene = message.scene;
      this.error =
        message.status === "committed" ? null : errorText[message.status];
    },
  },
});
