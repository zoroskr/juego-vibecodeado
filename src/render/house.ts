import {
  DynamicTexture,
  MeshBuilder,
  StandardMaterial,
  Color3,
  type Mesh,
  type Scene,
} from "@babylonjs/core";
import type { LevelDef } from "../levels/types";
import type { Palette } from "./materials";

/** Profundidades del corte lateral (cámara en z negativo mirando a +z). */
export const Z = {
  front: -1.2,
  back: 2.2,
  characters: 0,
  stairs: 1.3,
} as const;

const WALL_T = 0.2;
const SLAB_T = 0.3;
const DOOR_H = 2.3;

function box(
  scene: Scene,
  name: string,
  palette: Palette,
  color: string,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
): Mesh {
  const mesh = MeshBuilder.CreateBox(
    name,
    { width: x1 - x0, height: y1 - y0, depth: z1 - z0 },
    scene,
  );
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.material = palette.get(color);
  mesh.isPickable = false;
  return mesh;
}

function roomLabel(scene: Scene, text: string, x: number, y: number): void {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.font = "bold 56px sans-serif";
    ctx.fillStyle = "rgba(40,30,20,0.55)";
    ctx.textAlign = "center";
    ctx.fillText(text, 256, 68);
  }
  const texture = new DynamicTexture(`label-${text}`, canvas, scene, true);
  texture.hasAlpha = true;
  texture.update();
  const material = new StandardMaterial(`label-mat-${text}`, scene);
  material.diffuseTexture = texture;
  material.useAlphaFromDiffuseTexture = true;
  material.emissiveColor = Color3.White();
  material.disableLighting = true;
  const plane = MeshBuilder.CreatePlane(`label-${text}`, { width: 2.4, height: 0.45 }, scene);
  plane.material = material;
  plane.position.set(x, y, Z.back - WALL_T - 0.02);
}

/** Construye la casa en corte (casa de muñecas) con formas simples, a partir del nivel. */
export function buildHouse(scene: Scene, level: LevelDef, palette: Palette): void {
  const { width: W, floorHeight: H, floors } = level.house;
  const top = floors.length * H;

  // Terreno, vereda y calle
  box(scene, "grass", palette, "#7cb563", -30, 50, -0.6, -0.02, -1.5, 30);
  box(scene, "sidewalk", palette, "#c9c4b8", -30, 50, -0.6, -0.01, -4, -1.5);
  box(scene, "street", palette, "#4d4f55", -30, 50, -0.62, -0.05, -14, -4);

  // Losas de cada piso; la del piso de arriba deja el hueco de la escalera atrás.
  const stairsGap = level.stairs.map((s) => [
    Math.min(s.lowerX, s.upperX) - 0.3,
    Math.max(s.lowerX, s.upperX) + 0.3,
    s.lowerFloor + 1,
  ]);
  for (let f = 0; f <= floors.length; f++) {
    const y = f * H;
    const color = f === 0 ? "#9b7a55" : "#8a6a48";
    const gaps = stairsGap.filter(([, , floor]) => floor === f);
    if (gaps.length === 0) {
      box(scene, `slab-${f}`, palette, color, -WALL_T, W + WALL_T, y - SLAB_T, y, Z.front, Z.back);
      continue;
    }
    box(scene, `slab-${f}-front`, palette, color, -WALL_T, W + WALL_T, y - SLAB_T, y, Z.front, 0.6);
    let cursor = -WALL_T;
    for (const [g0 = 0, g1 = 0] of gaps) {
      box(scene, `slab-${f}-back-${g0}`, palette, color, cursor, g0, y - SLAB_T, y, 0.6, Z.back);
      cursor = g1;
    }
    box(
      scene,
      `slab-${f}-back-end`,
      palette,
      color,
      cursor,
      W + WALL_T,
      y - SLAB_T,
      y,
      0.6,
      Z.back,
    );
  }

  floors.forEach((floor, f) => {
    const y0 = f * H;
    for (const room of floor.rooms) {
      // Pared del fondo y zócalo
      box(
        scene,
        `wall-${room.id}`,
        palette,
        room.wallColor,
        room.x0,
        room.x1,
        y0,
        y0 + H,
        Z.back - WALL_T,
        Z.back,
      );
      box(
        scene,
        `base-${room.id}`,
        palette,
        "#6e5238",
        room.x0,
        room.x1,
        y0,
        y0 + 0.15,
        Z.back - WALL_T - 0.05,
        Z.back - WALL_T,
      );
      roomLabel(scene, room.name, (room.x0 + room.x1) / 2, y0 + H - 0.75);
      // Tabique con puerta en el borde izquierdo de cada habitación interior
      if (room.x0 > 0) {
        box(
          scene,
          `post-${room.id}`,
          palette,
          "#f1ead9",
          room.x0 - 0.08,
          room.x0 + 0.08,
          y0,
          y0 + H,
          0.8,
          Z.back - WALL_T,
        );
        box(
          scene,
          `lintel-${room.id}`,
          palette,
          "#f1ead9",
          room.x0 - 0.08,
          room.x0 + 0.08,
          y0 + DOOR_H,
          y0 + H,
          Z.front,
          0.8,
        );
      }
    }
    // Paredes exteriores laterales (la de la izquierda tiene la puerta de entrada en planta baja)
    box(scene, `side-r-${f}`, palette, "#e7dcc6", W, W + WALL_T, y0, y0 + H, Z.front, Z.back);
    if (f === level.exit.floor) {
      box(scene, `side-l-${f}-back`, palette, "#e7dcc6", -WALL_T, 0, y0, y0 + H, 0.8, Z.back);
      box(
        scene,
        `side-l-${f}-lintel`,
        palette,
        "#e7dcc6",
        -WALL_T,
        0,
        y0 + DOOR_H,
        y0 + H,
        Z.front,
        0.8,
      );
      box(
        scene,
        `door-${f}`,
        palette,
        "#7a4b2a",
        -WALL_T - 0.9,
        -WALL_T - 0.85,
        y0,
        y0 + DOOR_H,
        Z.front,
        -0.2,
      );
    } else {
      box(scene, `side-l-${f}`, palette, "#e7dcc6", -WALL_T, 0, y0, y0 + H, Z.front, Z.back);
    }
  });

  // Escaleras: escalones de madera entre los dos pisos
  for (const stairs of level.stairs) {
    const steps = 12;
    const y0 = stairs.lowerFloor * H;
    const dx = (stairs.upperX - stairs.lowerX) / steps;
    for (let i = 0; i < steps; i++) {
      const xa = stairs.lowerX + dx * i;
      const xb = xa + dx;
      box(
        scene,
        `step-${stairs.id}-${i}`,
        palette,
        i % 2 === 0 ? "#a5774a" : "#956a40",
        Math.min(xa, xb),
        Math.max(xa, xb),
        y0,
        y0 + ((i + 1) * H) / steps,
        Z.stairs - 0.5,
        Z.stairs + 0.5,
      );
    }
  }

  // Techo a dos aguas
  const roofH = 2.6;
  const half = W / 2 + 0.8;
  const slope = Math.hypot(half, roofH);
  const angle = Math.atan2(roofH, half);
  for (const side of [-1, 1] as const) {
    const roof = MeshBuilder.CreateBox(
      `roof-${side}`,
      { width: slope + 0.3, height: 0.3, depth: Z.back - Z.front + 0.8 },
      scene,
    );
    roof.material = palette.get("#b5523b");
    roof.rotation.z = -side * angle;
    roof.position.set(W / 2 + (side * half) / 2, top + roofH / 2, (Z.front + Z.back) / 2);
  }
  // Frontón (triángulo trasero) aproximado con una caja que tapa el fondo
  box(scene, "attic", palette, "#d8c9aa", 0, W, top, top + roofH * 0.55, Z.back - WALL_T, Z.back);
  box(
    scene,
    "chimney",
    palette,
    "#8f3f2e",
    W * 0.72,
    W * 0.72 + 0.9,
    top + 0.8,
    top + roofH + 0.6,
    0.6,
    1.4,
  );

  // Muebles (formas simples)
  for (const prop of level.props) {
    const y0 = prop.floor * H;
    box(
      scene,
      `prop-${prop.id}`,
      palette,
      prop.color,
      prop.x - prop.width / 2,
      prop.x + prop.width / 2,
      y0,
      y0 + prop.height,
      prop.z - prop.depth / 2,
      prop.z + prop.depth / 2,
    );
  }

  // Árboles low-poly de decoración
  for (const [x, z, s] of [
    [-6, 3, 1.2],
    [-10, 6, 1.6],
    [25, 2.5, 1.3],
    [29, 7, 1.7],
  ] as const) {
    const trunk = MeshBuilder.CreateCylinder(
      `trunk-${x}`,
      { height: 2 * s, diameter: 0.45 * s, tessellation: 6 },
      scene,
    );
    trunk.position.set(x, s, z);
    trunk.material = palette.get("#6d4c33");
    const crown = MeshBuilder.CreateIcoSphere(
      `crown-${x}`,
      { radius: 1.5 * s, subdivisions: 1 },
      scene,
    );
    crown.position.set(x, 2.6 * s, z);
    crown.material = palette.get("#4f9a4a");
  }
}
