import type Phaser from "phaser";

/** Reproduce un destello localizado y revela la nueva forma entre dos fundidos. */
export function playEvolution(
  scene: Phaser.Scene,
  resident: Phaser.GameObjects.Container,
  reveal: () => void,
  done: () => void,
): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    reveal();
    done();
    return;
  }

  scene.tweens.add({
    targets: resident,
    alpha: 0.25,
    duration: 270,
    yoyo: true,
    onYoyo: () => {
      reveal();
      const { x, y } = resident;
      const flash = scene.add
        .circle(x, y - 10, 26, 0xffe8a1, 0.55)
        .setDepth(resident.depth + 1);
      scene.tweens.add({
        targets: flash,
        alpha: 0,
        scale: 2.5,
        duration: 260,
        onComplete: () => flash.destroy(),
      });
      for (let index = 0; index < 12; index += 1) {
        const angle = (index * Math.PI) / 6;
        const spark = scene.add
          .circle(x, y - 10, 2 + (index % 3), 0xffdc83)
          .setDepth(resident.depth + 1);
        scene.tweens.add({
          targets: spark,
          x: x + Math.cos(angle) * 69,
          y: y - 10 + Math.sin(angle) * 58,
          alpha: 0,
          scale: 0.25,
          duration: 270,
          ease: "Quad.Out",
          onComplete: () => spark.destroy(),
        });
      }
    },
    onComplete: done,
  });
}
