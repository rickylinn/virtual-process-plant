// The WebGL scene and the SVG readouts use the same orthographic projection.
export const pivot = { x: 368, y: 154 };
export const tankLevel = (percent: number) => 232 - 1.55 * percent;
export const home = { yaw: 0, pitch: Math.asin(0.22) };
export type Orbit = typeof home;
export const worldY = (y: number) => -y / Math.cos(home.pitch);

export function rotate(view: Orbit, dx: number, dy: number): Orbit {
  return {
    yaw: (view.yaw - dx) % (2 * Math.PI),
    pitch: Math.max(0.04, Math.min(1.32, view.pitch + dy)),
  };
}

export function projection(view: Orbit) {
  const sin = Math.sin(view.pitch);
  const cos = Math.cos(view.pitch);
  const side = Math.sin(view.yaw);
  const front = Math.cos(view.yaw);
  // Keep the feet, rim, and cutaway in frame at steep viewing angles.
  const zoom = Math.min(1, 146 / (Math.abs(worldY(127)) * cos + 85 * sin));
  return {
    direction: { x: side * cos, y: sin, z: front * cos },
    zoom,
    sin,
    front,
    project(x: number, y: number, z = 0) {
      const dx = x - pivot.x;
      return {
        x: pivot.x + zoom * (dx * front - z * side),
        y:
          pivot.y +
          zoom * (-worldY(y - pivot.y) * cos + (dx * side + z * front) * sin),
      };
    },
  };
}
export type Projection = ReturnType<typeof projection>;
