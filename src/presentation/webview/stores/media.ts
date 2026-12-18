import { defineStore } from "pinia";
import type { ResidentMedia } from "../../../domain/habitat/media";

export const useMediaStore = defineStore("residentMedia", {
  state: () => ({ entries: [] as ResidentMedia[] }),
  actions: {
    forSpecies(species: string) {
      return this.entries.find((entry) => entry.species === species);
    },
  },
});
