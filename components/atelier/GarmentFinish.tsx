"use client";

import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, TubeGeometry, CatmullRomCurve3, MeshStandardMaterial, Vector2, Vector3 } from "three";
import { garmentPoint, collarPoint, sleevePoint, tableUvs, HEM_Y, NECK_Y, WAIST_Y, type CuttingLayout, type PlacedPanel } from "@/lib/garment-geometry";
import { ATELIER_TIMELINE } from "@/lib/timeline";
import { createCottonMaterial, type FabricMaps } from "./fabric";
import { useAtelierFrame, useBuilt } from "./useAtelierProgress";

const FRONT = Math.PI / 2;

/** Bilinear coordinates from the cut panel: the placket matches the cloth under it. */
const interpolateUV = (panel: PlacedPanel, u: number, v: number, uv: Float32Array): Vector2 => {
  const { columns, rows } = panel.shape;
  const col = Math.min(columns - 1, Math.floor(u * columns));
  const row = Math.min(rows - 1, Math.floor(v * rows));
  const a = u * columns - col, b = v * rows - row;
  const at = (i: number, j: number) => new Vector2(uv[(j * (columns + 1) + i) * 2]!, uv[(j * (columns + 1) + i) * 2 + 1]!);
  return at(col, row).lerp(at(col + 1, row), a).lerp(at(col, row + 1).lerp(at(col + 1, row + 1), a), b);
};

/**
 * Finished folded placket, hem stitching and gathered cuff seams. They are
 * deliberately understated, so the original wax print and pearl-like buttons
 * remain the focus, as in the campaign photograph.
 */
export const GarmentFinish = ({ layout, maps }: { readonly layout: CuttingLayout; readonly maps: FabricMaps }) => {
  const built = useBuilt(() => {
    const group = new Group();
    const cotton = createCottonMaterial(maps);
    cotton.side = DoubleSide;
    const thread = new MeshStandardMaterial({ color: "#392a27", roughness: 0.95 });
    const addSeam = (points: Vector3[], radius = 0.0028) => {
      const geometry = new TubeGeometry(new CatmullRomCurve3(points), points.length * 2, radius, 5, false);
      const mesh = new Mesh(geometry, thread);
      mesh.receiveShadow = true;
      group.add(mesh);
    };

    // Separate upper/lower strips use the same material registration as their
    // underlying cut panels; the overlap is a real raised, fabric-covered edge.
    for (const [index, top, bottom] of [[0, NECK_Y, WAIST_Y], [3, WAIST_Y, HEM_Y]] as const) {
      const panel = layout.panels[index]!;
      const uv = tableUvs(panel);
      const rows = index === 0 ? 32 : 64;
      const vertices: number[] = [], texture: number[] = [], indices: number[] = [];
      const edges: Vector3[][] = [[], []];
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        const y = top + (bottom - top) * v;
        for (let i = 0; i <= 4; i++) {
          const u = i / 4;
          const theta = FRONT + (u - 0.5) * 0.155;
          const point = garmentPoint(theta, y, 0.046 + 0.005 * Math.sin(u * Math.PI));
          vertices.push(point.x, point.y, point.z);
          const tex = interpolateUV(panel, 0.95 + u * 0.05, v, uv);
          texture.push(tex.x, tex.y);
          if (i === 0 || i === 4) edges[i === 0 ? 0 : 1]!.push(point.clone().add(new Vector3(0, 0, 0.005)));
          if (j < rows && i < 4) {
            const a = j * 5 + i;
            indices.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
          }
        }
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(vertices), 3));
      geometry.setAttribute("uv", new BufferAttribute(new Float32Array(texture), 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const strip = new Mesh(geometry, cotton);
      strip.castShadow = strip.receiveShadow = true;
      group.add(strip);
      edges.forEach((edge) => addSeam(edge, 0.0022));
    }

    // Stitched lip of the collar, sleeve cuff and dress hem, all mapped to the
    // authored cloth surfaces rather than suspended in the space of the model.
    const ring = (sample: (u: number) => Vector3) => Array.from({ length: 97 }, (_, i) => sample(i / 96));
    addSeam(ring((u) => collarPoint(u, 0.07)), 0.0032);
    addSeam(ring((u) => garmentPoint(u * Math.PI * 2, HEM_Y + 0.04, 0.039)), 0.003);
    for (const side of [1, -1] as const) {
      addSeam(ring((u) => sleevePoint(side, u * Math.PI * 2, 0.925)), 0.0033);
      addSeam(ring((u) => sleevePoint(side, u * Math.PI * 2, 0.985)), 0.0033);
    }
    group.visible = false;
    return group;
  }, maps.shared, [layout, maps]);

  useAtelierFrame((p) => { built.visible = p >= ATELIER_TIMELINE.sew[1] + 0.015; });
  return <primitive object={built} />;
};
