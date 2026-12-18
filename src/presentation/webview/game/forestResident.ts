import Phaser from "phaser";
import {
  defaultPreferences,
  type ResidentPreferences,
} from "../../../domain/habitat/preferences";
import { isSpecies, type Species } from "../../../domain/habitat/species";
import type { Resident } from "../../../domain/habitat/resident";
import type { createSpriteCache } from "./spriteCache";
import { playEvolution } from "./evolutionEffect";

const forms = {
  charmander: { body: 0xc4ab73, accent: 0x77974d, size: 1 },
  charmeleon: { body: 0xb96b58, accent: 0xe7b565, size: 1.12 },
  charizard: { body: 0x627f9b, accent: 0xe6a86f, size: 1.28 },
} satisfies Record<Species, { body: number; accent: number; size: number }>;

function formFor(species: string) {
  if (isSpecies(species)) {
    return forms[species];
  }
  let hue = 0;
  for (const character of species) {
    hue = (31 * hue + character.charCodeAt(0)) % 360;
  }
  return {
    body: Phaser.Display.Color.HSLToColor(hue / 360, 0.44, 0.63).color,
    accent: Phaser.Display.Color.HSLToColor(
      ((hue + 70) % 360) / 360,
      0.45,
      0.46,
    ).color,
    size: 1,
  };
}

/** Crea una representación provisional con una ruta propia y efectos acotados. */
export function createForestResident(
  scene: Phaser.Scene,
  entry: Resident,
  lane: number,
  select: (id: string) => void,
  acquireSprite: ReturnType<typeof createSpriteCache>,
) {
  const selection = scene.add
    .ellipse(0, 12, 51, 21)
    .setStrokeStyle(2, 0xf3d890)
    .setVisible(false);
  const body = scene.add.ellipse(0, -4, 42, 35);
  const tuft = scene.add.ellipse(1, -24, 17, 23);
  const leftEye = scene.add.circle(-7, -7, 2, 0x302f2d);
  const rightEye = scene.add.circle(7, -7, 2, 0x302f2d);
  const left = lane < 4;
  const x = left ? 110 : 530;
  const y = 163 + 44 * (lane % 4);
  const view = scene.add.container(x, y, [
    selection,
    body,
    tuft,
    leftEye,
    rightEye,
  ]);
  view.setDepth(y).setInteractive({
    hitArea: new Phaser.Geom.Rectangle(-26, -39, 52, 63),
    hitAreaCallback: Phaser.Geom.Rectangle.Contains,
    useHandCursor: true,
  });
  view.on("pointerdown", () => select(entry.id));

  const walking = scene.tweens.add({
    targets: view,
    x: left ? 262 : 378,
    duration: 6500 + lane * 530,
    ease: "Sine.inOut",
    yoyo: true,
    repeat: -1,
  });
  const breathing = scene.tweens.add({
    targets: body,
    scaleY: 0.9,
    duration: 370 + (lane % 4) * 30,
    yoyo: true,
    repeat: -1,
  });

  let hasShiny = false;
  let visibleSpecies = entry.species;
  let sprite: Phaser.GameObjects.Sprite | undefined;
  let spriteUrl: string | undefined;
  let lease: ReturnType<typeof acquireSprite> | undefined;

  function reveal(species: string): void {
    visibleSpecies = species;
    const form = formFor(species);
    body.setFillStyle(hasShiny ? 0xd0a955 : form.body);
    tuft.setFillStyle(hasShiny ? 0xc57db4 : form.accent);
    view.setScale(form.size * size);
  }

  let shownSpecies = entry.species;
  let size = defaultPreferences.size;

  function applyPreferences(
    value: ResidentPreferences = defaultPreferences,
  ): void {
    size = value.size;
    hasShiny = value.shiny === true;
    walking.setTimeScale(value.speed);
    reveal(visibleSpecies);
  }

  applyPreferences(entry.preferences);
  reveal(shownSpecies);
  return {
    lane,
    applyPreferences,

    select(selected: boolean) {
      selection.setVisible(selected);
    },

    updateSprite(
      resolve: (species: string, shiny: boolean) => string | undefined,
    ) {
      const url = resolve(visibleSpecies, hasShiny);
      if (url === spriteUrl) {
        return;
      }

      spriteUrl = url;
      sprite?.destroy();
      sprite = undefined;
      lease?.release();
      lease = undefined;
      for (const shape of [body, tuft, leftEye, rightEye]) {
        shape.setVisible(true);
      }
      if (!url) {
        return;
      }

      const pending = acquireSprite(url);
      lease = pending;
      void pending.ready.then((loaded) => {
        if (!loaded || lease !== pending) {
          return;
        }
        sprite = scene.add.sprite(0, -9, pending.key).play(pending.key);
        view.add(sprite);
        for (const shape of [body, tuft, leftEye, rightEye]) {
          shape.setVisible(false);
        }
      });
    },

    updateSpecies(species: string, animated: boolean, finish: () => void) {
      if (shownSpecies === species) {
        return;
      }
      shownSpecies = species;
      if (!animated) {
        reveal(species);
        return;
      }

      walking.pause();
      playEvolution(
        scene,
        view,
        () => reveal(species),
        () => {
          walking.resume();
          finish();
        },
      );
    },

    destroy() {
      sprite?.destroy();
      lease?.release();
      lease = undefined;
      walking.stop();
      breathing.stop();
      scene.tweens.killTweensOf(view);
      view.destroy();
    },
  };
}
