// Avoid mounting the asynchronous Three renderer if WebGL2 is blocked.
export function supportsCity(create: () => HTMLCanvasElement) {
  try {
    const gl = create().getContext("webgl2");
    if (!gl || gl.isContextLost()) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
