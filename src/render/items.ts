import { Mesh, MeshBuilder, TransformNode, Vector3, type Scene } from "@babylonjs/core";
import type { ItemDef, PropDef } from "../levels/types";
import type { Palette } from "./materials";

/** Objetos chicos hechos por código, con forma de caricatura. */

function banana(scene: Scene, palette: Palette, name: string, color: string): TransformNode {
  const root = new TransformNode(name, scene);
  const path: Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = -0.9 + (i / 16) * 1.8;
    path.push(new Vector3(Math.sin(a) * 0.3, -Math.cos(a) * 0.3 + 0.3, 0));
  }
  const body = MeshBuilder.CreateTube(
    `${name}-body`,
    {
      path,
      radiusFunction: (i) => 0.025 + Math.sin((i / 16) * Math.PI) * 0.055,
      tessellation: 10,
      cap: Mesh.CAP_ALL,
    },
    scene,
  );
  body.material = palette.get(color);
  body.parent = root;
  const tip = MeshBuilder.CreateSphere(`${name}-tip`, { diameter: 0.05 }, scene);
  tip.material = palette.get("#5b3b1f");
  tip.position = path[0]?.clone() ?? Vector3.Zero();
  tip.parent = root;
  const stem = MeshBuilder.CreateCylinder(`${name}-stem`, { height: 0.08, diameter: 0.04 }, scene);
  stem.material = palette.get("#7a6a2a");
  stem.position = path[16]?.add(new Vector3(0.02, 0.03, 0)) ?? Vector3.Zero();
  stem.rotation.z = -0.8;
  stem.parent = root;
  return root;
}

function glueTube(scene: Scene, palette: Palette, name: string, color: string): TransformNode {
  const root = new TransformNode(name, scene);
  const body = MeshBuilder.CreateCylinder(
    `${name}-body`,
    { height: 0.32, diameterTop: 0.1, diameterBottom: 0.16, tessellation: 16 },
    scene,
  );
  body.material = palette.get(color);
  body.position.y = 0.16;
  body.parent = root;
  const label = MeshBuilder.CreateCylinder(
    `${name}-label`,
    { height: 0.12, diameterTop: 0.125, diameterBottom: 0.145, tessellation: 16 },
    scene,
  );
  label.material = palette.get("#e25b3a");
  label.position.y = 0.13;
  label.parent = root;
  const cap = MeshBuilder.CreateCylinder(`${name}-cap`, { height: 0.1, diameter: 0.07 }, scene);
  cap.material = palette.get("#2f6fd0");
  cap.position.y = 0.37;
  cap.parent = root;
  return root;
}

/** El objeto que se junta (banana, pegamento...). */
export function buildItem(
  scene: Scene,
  palette: Palette,
  item: ItemDef,
  name: string,
): TransformNode {
  const node =
    item.shape === "tube"
      ? glueTube(scene, palette, name, item.color)
      : banana(scene, palette, name, item.color);
  for (const m of node.getChildMeshes()) m.isPickable = false;
  return node;
}

/** Cáscara tirada en el piso. */
export function buildPeel(scene: Scene, palette: Palette, name: string): TransformNode {
  const root = new TransformNode(name, scene);
  for (let i = 0; i < 4; i++) {
    const petal = MeshBuilder.CreateSphere(`${name}-p${i}`, { diameter: 0.34, segments: 8 }, scene);
    petal.scaling.set(1, 0.12, 0.42);
    const a = (i / 4) * Math.PI * 2 + 0.4;
    petal.rotation.y = -a;
    petal.position.set(Math.cos(a) * 0.15, 0.025, Math.sin(a) * 0.15);
    petal.material = palette.get(i % 2 === 0 ? "#f5d33b" : "#e9c22c");
    petal.parent = root;
  }
  const center = MeshBuilder.CreateSphere(`${name}-c`, { diameter: 0.16, segments: 8 }, scene);
  center.scaling.y = 0.5;
  center.position.y = 0.04;
  center.material = palette.get("#8b6a2a");
  center.parent = root;
  return root;
}

/** Charco de pegamento (en el asiento del sillón). */
export function buildGluePuddle(scene: Scene, palette: Palette, name: string): TransformNode {
  const root = new TransformNode(name, scene);
  const blobs: [number, number, number][] = [
    [0, 0, 0.7],
    [0.28, 0.08, 0.38],
    [-0.3, -0.05, 0.42],
    [0.05, -0.18, 0.3],
  ];
  blobs.forEach(([x, z, d], i) => {
    const m = MeshBuilder.CreateSphere(`${name}-${i}`, { diameter: d, segments: 10 }, scene);
    m.scaling.y = 0.1;
    m.position.set(x, 0.02, z);
    const mat = palette.get("#eafbe0");
    mat.specularColor.set(0.6, 0.6, 0.6);
    mat.specularPower = 40;
    m.material = mat;
    m.parent = root;
  });
  return root;
}

/** Muebles dibujados por código, por nombre ("@curtain"). Si no se conoce, una caja. */
export function buildProcedural(scene: Scene, palette: Palette, prop: PropDef): TransformNode {
  const root = new TransformNode(`prop-${prop.id}`, scene);
  if (prop.model === "@curtain") {
    // Cortinado largo colgado de un barral, con pliegues
    const folds = 7;
    const color = prop.color ?? "#c8553d";
    for (let i = 0; i < folds; i++) {
      const fold = MeshBuilder.CreateCylinder(
        `${root.name}-fold-${i}`,
        { height: prop.height - 0.1, diameter: (prop.width / folds) * 1.5, tessellation: 12 },
        scene,
      );
      fold.scaling.z = 0.5;
      fold.position.set(
        -prop.width / 2 + (i + 0.5) * (prop.width / folds),
        (prop.height - 0.1) / 2,
        0,
      );
      fold.material = palette.get(i % 2 === 0 ? color : "#b0462f");
      fold.parent = root;
    }
    const rod = MeshBuilder.CreateCylinder(
      `${root.name}-rod`,
      { height: prop.width + 0.4, diameter: 0.06 },
      scene,
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.y = prop.height - 0.04;
    rod.material = palette.get("#c9a24a");
    rod.parent = root;
    const tie = MeshBuilder.CreateTorus(
      `${root.name}-tie`,
      { diameter: 0.3, thickness: 0.05 },
      scene,
    );
    tie.position.set(prop.width / 2 - 0.15, prop.height * 0.45, 0);
    tie.material = palette.get("#e7c25a");
    tie.parent = root;
  } else {
    const box = MeshBuilder.CreateBox(
      `${root.name}-box`,
      { width: prop.width, height: prop.height, depth: prop.depth },
      scene,
    );
    box.position.y = prop.height / 2;
    box.material = palette.get(prop.color ?? "#999999");
    box.parent = root;
  }
  for (const m of root.getChildMeshes()) m.isPickable = false;
  return root;
}
