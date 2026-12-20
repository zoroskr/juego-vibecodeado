import { Color3, StandardMaterial, type Scene } from "@babylonjs/core";

/** Cache de materiales lisos por color, estilo low-poly sin brillo. */
export class Palette {
  private readonly cache = new Map<string, StandardMaterial>();

  constructor(private readonly scene: Scene) {}

  get(hex: string, alpha = 1): StandardMaterial {
    const key = `${hex}:${alpha}`;
    let material = this.cache.get(key);
    if (!material) {
      material = new StandardMaterial(`mat-${key}`, this.scene);
      material.diffuseColor = Color3.FromHexString(hex);
      material.specularColor = Color3.Black();
      material.alpha = alpha;
      this.cache.set(key, material);
    }
    return material;
  }
}
