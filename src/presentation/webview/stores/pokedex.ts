import { defineStore } from "pinia";
import {
  normalizePokedexQuery,
  type PokedexResult,
} from "../../../domain/catalog/pokedexEntry";
import type { HostMessage } from "../../../shared/protocol";

interface PokedexState {
  query: string;
  requestId: string | null;
  result: PokedexResult | null;
  invalid: boolean;
}

export const usePokedexStore = defineStore("pokedex", {
  state: (): PokedexState => ({
    query: "",
    requestId: null,
    result: null,
    invalid: false,
  }),

  actions: {
    requestLookup(requestId: string) {
      if (this.requestId) {
        return;
      }

      const query = normalizePokedexQuery(this.query);
      this.result = null;
      this.invalid = !query;
      if (!query) {
        return;
      }
      this.requestId = requestId;
      return { type: "pokedexLookup" as const, requestId, query };
    },

    receive(message: Extract<HostMessage, { type: "pokedexResult" }>): void {
      if (message.requestId === this.requestId) {
        this.requestId = null;
        this.result = message.result;
      }
    },
  },
});
