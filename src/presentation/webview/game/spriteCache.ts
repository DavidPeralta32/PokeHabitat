import Phaser from "phaser";
import { spriteSheet } from "../../../domain/habitat/media";

interface CachedSprite {
  key: string;
  references: number;
  image: HTMLImageElement;
  ready: Promise<boolean>;
}

/** Reutiliza una sola textura y animación por hoja mientras exista algún usuario. */
export function createSpriteCache(scene: Phaser.Scene) {
  const sprites = new Map<string, CachedSprite>();
  let serial = 0;
  let disposed = false;

  function remove(url: string, cached: CachedSprite): void {
    sprites.delete(url);
    if (scene.anims.exists(cached.key)) {
      scene.anims.remove(cached.key);
    }
    if (scene.textures.exists(cached.key)) {
      scene.textures.remove(cached.key);
    }
    cached.image.removeAttribute("src");
  }

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    disposed = true;
    for (const [url, cached] of sprites) {
      remove(url, cached);
    }
  });

  function create(url: string): CachedSprite {
    const key = `resident-sheet-${++serial}`;
    const image = new Image();
    image.src = url;
    const ready = image
      .decode()
      .then(() => {
        if (
          disposed ||
          image.naturalWidth !==
            spriteSheet.frameWidth * spriteSheet.frameCount ||
          image.naturalHeight !== spriteSheet.frameHeight
        ) {
          return false;
        }
        const texture = scene.textures.addSpriteSheet(key, image, {
          frameWidth: spriteSheet.frameWidth,
          frameHeight: spriteSheet.frameHeight,
        });
        if (!texture) {
          return false;
        }
        scene.anims.create({
          key,
          frames: scene.anims.generateFrameNumbers(key, {
            start: 0,
            end: spriteSheet.frameCount - 1,
          }),
          frameRate: 7,
          repeat: -1,
        });
        return true;
      })
      .catch(() => false);
    return { key, references: 0, image, ready };
  }

  return (url: string) => {
    let cached = sprites.get(url);
    if (!cached) {
      cached = create(url);
      sprites.set(url, cached);
    }
    const entry = cached;
    entry.references += 1;
    return {
      key: entry.key,
      ready: entry.ready,
      release() {
        entry.references -= 1;
        if (entry.references === 0) {
          void entry.ready.then(() => {
            if (
              !disposed &&
              entry.references === 0 &&
              sprites.get(url) === entry
            ) {
              remove(url, entry);
            }
          });
        }
      },
    };
  };
}
