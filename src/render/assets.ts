import {
  LoadAssetContainerAsync,
  PBRMaterial,
  TransformNode,
  Vector3,
  type AbstractMesh,
  type AnimationGroup,
  type AssetContainer,
  type Scene,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

/**
 * Modelos .glb de `src/assets/models/`. En el build quedan embebidos en el JS (como data URL),
 * así el juego es un solo paquete que se puede subir a cualquier lado.
 */
const MODEL_URLS: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>("../assets/models/**/*.glb", {
      query: "?url",
      import: "default",
      eager: true,
    }),
  ).map(([path, url]) => [path.replace("../assets/models/", ""), url]),
);

export interface ModelInstance {
  root: TransformNode;
  meshes: AbstractMesh[];
  animations: AnimationGroup[];
}

/** Caja donde tiene que entrar un modelo: ancho (x), alto (y) y profundidad (z), en metros. */
export interface FitBox {
  width: number;
  height: number;
  depth: number;
}

/**
 * Carga modelos glTF (una vez por archivo y por escena) y crea instancias.
 * Los materiales se ajustan a un look mate de caricatura.
 */
export class ModelLibrary {
  private readonly containers = new Map<string, Promise<AssetContainer>>();

  constructor(
    private readonly scene: Scene,
    private readonly maxLights: number,
  ) {}

  load(path: string): Promise<AssetContainer> {
    let container = this.containers.get(path);
    if (!container) {
      const url = MODEL_URLS[path];
      if (url === undefined) return Promise.reject(new Error(`No existe el modelo "${path}"`));
      container = LoadAssetContainerAsync(url, this.scene, { pluginExtension: ".glb" }).then(
        (c) => {
          for (const material of c.materials) {
            if (material instanceof PBRMaterial) {
              material.metallic = 0;
              material.roughness = 0.85;
              material.maxSimultaneousLights = this.maxLights;
              material.environmentIntensity = 0;
            }
          }
          return c;
        },
      );
      this.containers.set(path, container);
    }
    return container;
  }

  /** Crea una instancia del modelo. Los materiales se clonan sólo si `cloneMaterials`. */
  async instantiate(path: string, name: string, cloneMaterials = false): Promise<ModelInstance> {
    const container = await this.load(path);
    const entries = container.instantiateModelsToScene((n) => `${name}-${n}`, cloneMaterials);
    const root = new TransformNode(name, this.scene);
    for (const node of entries.rootNodes) node.parent = root;
    const meshes = root.getChildMeshes(false);
    for (const mesh of meshes) mesh.isPickable = false;
    return { root, meshes, animations: entries.animationGroups };
  }

  /**
   * Instancia un modelo de mueble y lo escala uniforme para que entre en `box`, apoyado en el
   * piso y centrado. `rotationDeg` gira alrededor del eje vertical antes de medir.
   */
  async instantiateFitted(
    path: string,
    name: string,
    box: FitBox,
    rotationDeg: number,
  ): Promise<ModelInstance> {
    const inst = await this.instantiate(path, name);
    const pivot = new TransformNode(`${name}-pivot`, this.scene);
    inst.root.parent = pivot;
    pivot.rotation.y = (rotationDeg * Math.PI) / 180;
    pivot.computeWorldMatrix(true);
    const { min, max } = pivot.getHierarchyBoundingVectors(true);
    const size = max.subtract(min);
    const scale = Math.min(
      box.width / Math.max(size.x, 1e-3),
      box.height / Math.max(size.y, 1e-3),
      box.depth / Math.max(size.z, 1e-3),
    );
    const center = min.add(max).scale(0.5);
    const outer = new TransformNode(name, this.scene);
    pivot.parent = outer;
    pivot.scaling.setAll(scale);
    pivot.position = new Vector3(-center.x * scale, -min.y * scale, -center.z * scale);
    return { root: outer, meshes: inst.meshes, animations: inst.animations };
  }
}
