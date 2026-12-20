import {
  Color3,
  StandardMaterial,
  VertexBuffer,
  type BaseTexture,
  type Mesh,
  type Scene,
} from "@babylonjs/core";

/** Cantidad máxima de luces que ilumina cada material (sol + cielo + una lámpara por cuarto). */
export const MAX_LIGHTS = 12;

/** Cache de materiales lisos por color, estilo mate de caricatura. */
export class Palette {
  private readonly cache = new Map<string, StandardMaterial>();

  constructor(private readonly scene: Scene) {}

  get(hex: string, alpha = 1): StandardMaterial {
    const key = `${hex}:${alpha}`;
    let material = this.cache.get(key);
    if (!material) {
      material = new StandardMaterial(`mat-${key}`, this.scene);
      material.diffuseColor = Color3.FromHexString(hex);
      material.specularColor = new Color3(0.04, 0.04, 0.04);
      material.alpha = alpha;
      material.maxSimultaneousLights = MAX_LIGHTS;
      this.cache.set(key, material);
    }
    return material;
  }

  /** Material con textura (la repetición se arregla con `scaleUVs` en cada malla). */
  textured(name: string, texture: BaseTexture): StandardMaterial {
    const key = `tex:${name}`;
    let material = this.cache.get(key);
    if (!material) {
      material = new StandardMaterial(`mat-${key}`, this.scene);
      material.diffuseTexture = texture;
      material.specularColor = new Color3(0.03, 0.03, 0.03);
      material.maxSimultaneousLights = MAX_LIGHTS;
      this.cache.set(key, material);
    }
    return material;
  }

  /** Material que brilla solo (lamparitas, vidrios iluminados). */
  glow(hex: string): StandardMaterial {
    const key = `glow:${hex}`;
    let material = this.cache.get(key);
    if (!material) {
      material = new StandardMaterial(`mat-${key}`, this.scene);
      material.emissiveColor = Color3.FromHexString(hex);
      material.diffuseColor = Color3.Black();
      material.disableLighting = true;
      this.cache.set(key, material);
    }
    return material;
  }
}

/** Multiplica las coordenadas de textura de una malla para que la textura se repita. */
export function scaleUVs(mesh: Mesh, u: number, v: number, offsetU = 0, offsetV = 0): void {
  const uvs = mesh.getVerticesData(VertexBuffer.UVKind);
  if (!uvs) return;
  for (let i = 0; i < uvs.length; i += 2) {
    uvs[i] = (uvs[i] ?? 0) * u + offsetU;
    uvs[i + 1] = (uvs[i + 1] ?? 0) * v + offsetV;
  }
  mesh.setVerticesData(VertexBuffer.UVKind, uvs);
}
