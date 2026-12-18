<script setup lang="ts">
import { usePokedexStore } from "../stores/pokedex";

defineProps<{ addDisabled: boolean }>();
const emit = defineEmits<{ lookup: []; add: [species: string] }>();

const pokedex = usePokedexStore();

function addResult(): void {
  const result = pokedex.result;
  if (result?.status === "found") {
    emit("add", result.entry.name);
  }
}
const number = new Intl.NumberFormat("es");
const typeNames: Record<string, string> = {
  normal: "Normal",
  fire: "Fuego",
  water: "Agua",
  electric: "Eléctrico",
  grass: "Planta",
  ice: "Hielo",
  fighting: "Lucha",
  poison: "Veneno",
  ground: "Tierra",
  flying: "Volador",
  psychic: "Psíquico",
  bug: "Bicho",
  rock: "Roca",
  ghost: "Fantasma",
  dragon: "Dragón",
  dark: "Siniestro",
  steel: "Acero",
  fairy: "Hada",
  stellar: "Astral",
};
</script>

<template>
  <details class="pokedex">
    <summary>Pokédex</summary>
    <form @submit.prevent="$emit('lookup')">
      <label for="pokedex-query">Nombre o número de Pokédex</label>
      <div class="pokedex-search">
        <input
          id="pokedex-query"
          v-model="pokedex.query"
          type="search"
          maxlength="64"
          placeholder="charmander o 4"
          required
        />
        <button type="submit" :disabled="pokedex.requestId !== null">
          Buscar
        </button>
      </div>
    </form>
    <output class="pokedex-status">
      <template v-if="pokedex.requestId">Buscando…</template>
      <template v-else-if="pokedex.invalid"
        >Escribe un nombre válido o un número.</template
      >
      <template v-else-if="pokedex.result?.status === 'missing'"
        >No se encontró ese Pokémon.</template
      >
      <template v-else-if="pokedex.result?.status === 'unavailable'"
        >No se pudo consultar PokéAPI. Puedes volver a intentarlo.</template
      >
      <template v-else-if="pokedex.result?.status === 'found'"
        >Ficha cargada{{
          pokedex.result.fromCache ? " desde la caché" : ""
        }}.</template
      >
    </output>
    <article v-if="pokedex.result?.status === 'found'">
      <h2>#{{ pokedex.result.entry.id }} {{ pokedex.result.entry.name }}</h2>
      <dl>
        <dt>Tipos</dt>
        <dd>
          {{
            pokedex.result.entry.types
              .map((type) =>
                Object.hasOwn(typeNames, type) ? typeNames[type] : type,
              )
              .join(", ")
          }}
        </dd>
        <dt>Altura</dt>
        <dd>{{ number.format(pokedex.result.entry.height / 10) }} m</dd>
        <dt>Peso</dt>
        <dd>{{ number.format(pokedex.result.entry.weight / 10) }} kg</dd>
      </dl>
      <button type="button" :disabled="addDisabled" @click="addResult">
        Añadir al bosque
      </button>
    </article>
  </details>
</template>

<style scoped>
.pokedex {
  border-top: 1px solid var(--vscode-panel-border, #737373);
  margin-block-start: 1rem;
  padding-block: 0.75rem;
}

summary {
  cursor: pointer;
}

form {
  margin-block: 0.7rem 0.35rem;
}

.pokedex-search {
  display: flex;
  gap: 0.5rem;
  margin-block-start: 0.35rem;
  flex-wrap: wrap;
}

input {
  flex: 1;
  min-width: 8rem;
  max-width: 25rem;
  padding: 0.35rem 0.5rem;
  background: var(--vscode-input-background);
  color: var(--vscode-input-foreground);
  border: 1px solid
    var(--vscode-input-border, var(--vscode-panel-border, #737373));
}

.pokedex-status:not(:empty) {
  display: block;
  margin-block: 0.5rem;
}

dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 0.3rem 0.7rem;
}

dd {
  margin: 0;
}
</style>
