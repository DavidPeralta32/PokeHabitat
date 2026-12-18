export const speciesNames = {
  charmander: "Charmander",
  charmeleon: "Charmeleon",
  charizard: "Charizard",
} as const;

export type Species = keyof typeof speciesNames;

const nextSpecies: Record<Species, Species | null> = {
  charmander: "charmeleon",
  charmeleon: "charizard",
  charizard: null,
};

/** Comprueba un identificador antes de usarlo como especie del prototipo. */
export function isSpecies(value: unknown): value is Species {
  return typeof value === "string" && Object.hasOwn(speciesNames, value);
}

/** Devuelve la evolución directa que se puede solicitar en el bosque. */
export function getNextSpecies(species: Species): Species | null {
  return nextSpecies[species];
}
