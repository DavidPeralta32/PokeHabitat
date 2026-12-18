import Phaser from "phaser";
import type { SceneKind } from "../../../domain/habitat/preferences";
import type { Resident } from "../../../domain/habitat/resident";
import { createForestResident } from "./forestResident";
import { createSpriteCache } from "./spriteCache";
import { drawScenery } from "./scenery";

interface ForestCallbacks {
  selectResident(id: string): void;
  selectedId(): string | null;
  getResidents(): Resident[] | null;
  getScene(): SceneKind;
  getSprite(species: string, shiny: boolean): string | undefined;
  isEvolving(id: string): boolean;
  finishEvolution(id: string): void;
}

/** Construye el bosque y sincroniza los habitantes con la lista confirmada. */
export function startForest(
  parent: HTMLElement,
  callbacks: ForestCallbacks,
): () => void {
  const views = new Map<string, ReturnType<typeof createForestResident>>();
  let shown: Resident[] | null = null;
  let scenery: Phaser.GameObjects.Layer;
  let shownScene: SceneKind;
  let spriteCache: ReturnType<typeof createSpriteCache>;

  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: 640,
    height: 360,
    backgroundColor: "#26483b",
    audio: { noAudio: true },
    fps: { target: 30, limit: 30 },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: {
      create(this: Phaser.Scene) {
        spriteCache = createSpriteCache(this);
        scenery = this.add.layer().setDepth(-1);
        shownScene = callbacks.getScene();
        drawScenery(this, scenery, shownScene);
      },
      update(this: Phaser.Scene) {
        const scene = callbacks.getScene();
        if (scene !== shownScene) {
          shownScene = scene;
          drawScenery(this, scenery, scene);
        }
        const residents = callbacks.getResidents();
        if (residents && residents !== shown) {
          shown = residents;
          const ids = new Set(residents.map(({ id }) => id));
          for (const [id, view] of views) {
            if (!ids.has(id)) {
              view.destroy();
              views.delete(id);
            }
          }

          const usedLanes = new Set(
            Array.from(views.values(), ({ lane }) => lane),
          );
          for (const resident of residents) {
            const view = views.get(resident.id);
            if (view) {
              view.applyPreferences(resident.preferences);
              view.updateSpecies(
                resident.species,
                callbacks.isEvolving(resident.id),
                () => callbacks.finishEvolution(resident.id),
              );
              continue;
            }

            let lane = 0;
            while (usedLanes.has(lane)) {
              lane += 1;
            }
            usedLanes.add(lane);
            views.set(
              resident.id,
              createForestResident(
                this,
                resident,
                lane,
                callbacks.selectResident,
                spriteCache,
              ),
            );
            callbacks.finishEvolution(resident.id);
          }
        }

        const selected = callbacks.selectedId();
        for (const [id, view] of views) {
          view.select(id === selected);
          view.updateSprite(callbacks.getSprite);
        }
      },
    },
  });

  function syncVisibility(): void {
    if (!game.loop.started) {
      return;
    }

    if (document.hidden) {
      game.loop.sleep();
    } else if (!game.loop.running) {
      game.loop.wake();
    }
  }

  game.events.once(Phaser.Core.Events.POST_RENDER, syncVisibility);
  document.addEventListener("visibilitychange", syncVisibility);

  return () => {
    document.removeEventListener("visibilitychange", syncVisibility);
    game.events.off(Phaser.Core.Events.POST_RENDER, syncVisibility);
    game.destroy(true);
    if (game.loop.started && !game.loop.running) {
      game.loop.wake();
    }
  };
}
