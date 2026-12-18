import { defineStore } from "pinia";
import type { EvolutionChoices } from "../../../domain/habitat/evolutionChoices";
import type { HostMessage } from "../../../shared/protocol";

interface EvolutionState {
  requests: Map<string, string>;
  choices: Map<string, EvolutionChoices>;
}

export const useEvolutionStore = defineStore("evolutions", {
  state: (): EvolutionState => ({ requests: new Map(), choices: new Map() }),
  actions: {
    start(species: string, requestId: string) {
      if (this.requests.has(species)) {
        return;
      }
      this.requests.set(species, requestId);
      this.choices.delete(species);
      return { type: "evolutionLookup" as const, requestId, species };
    },

    receive(message: Extract<HostMessage, { type: "evolutionOptions" }>): void {
      if (this.requests.get(message.species) === message.requestId) {
        this.requests.delete(message.species);
        this.choices.set(message.species, message.choices);
      }
    },
  },
});
