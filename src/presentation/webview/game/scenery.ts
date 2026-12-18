import type Phaser from "phaser";
import type { SceneKind } from "../../../domain/habitat/preferences";

/** Sustituye el fondo sin recrear los habitantes ni sus animaciones. */
export function drawScenery(
  scene: Phaser.Scene,
  layer: Phaser.GameObjects.Layer,
  kind: SceneKind,
): void {
  layer.removeAll(true);
  const { add } = scene;
  if (kind === "meadow") {
    layer.add([
      add.rectangle(320, 180, 640, 360, 0xa7b775),
      add.ellipse(315, 210, 635, 245, 0xbac780),
      add.ellipse(337, 251, 510, 110, 0xd6bd87),
      add.ellipse(554, 294, 128, 42, 0x6d9d97),
    ]);
    for (const [x, y] of [
      [64, 145],
      [121, 94],
      [182, 121],
      [314, 99],
      [421, 118],
      [522, 119],
      [575, 190],
      [85, 309],
    ] as const) {
      layer.add([
        add.circle(x, y, 4, 0xffe9ad),
        add.circle(x + 9, y + 4, 3, 0xc87885),
        add.circle(x + 5, y - 7, 3, 0xfff5cd),
      ]);
    }
    return;
  }

  layer.add([
    add.rectangle(320, 180, 640, 360, 0x26483b),
    add.ellipse(320, 226, 490, 170, 0x76905b),
    add.ellipse(309, 253, 411, 65, 0xa8986c),
    add.ellipse(540, 294, 132, 49, 0x496f7f),
  ]);
  const trees = [
    [43, 122],
    [108, 86],
    [157, 133],
    [252, 80],
    [386, 106],
    [458, 80],
    [519, 127],
    [589, 100],
    [60, 291],
    [612, 277],
  ] as const;
  for (const [x, y] of trees) {
    layer.add([
      add.rectangle(x, y + 21, 11, 42, 0x54453a),
      add.ellipse(x, y - 16, 68, 90, 0x38644a),
      add.ellipse(x - 11, y - 32, 30, 46, 0x527d56),
    ]);
  }
}
