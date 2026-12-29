"use client";

import { useEffect, useRef } from "react";

const VERT = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision mediump float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform vec2 u_res;
uniform vec2 u_mouse;
uniform float u_vel;
uniform float u_dark;
uniform vec3 u_accent;

void main() {
  vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 uv = (v_uv - 0.5) * aspect;
  vec2 m = (u_mouse - 0.5) * aspect;

  float dMouse = length(uv - m);
  float mouseWarp = exp(-dMouse * 2.4) * (m.y - uv.y) * (0.28 + u_vel * 0.45);

  float wave = 0.22 * sin(uv.x * 1.9 + u_time * 0.28)
             + 0.09 * cos(uv.x * 3.7 - u_time * 0.19)
             + mouseWarp;

  float dist = uv.y - (uv.x * -0.26 + wave);
  float absDist = abs(dist);

  // Soft directional sculptural fold body (asymmetric silk-glass lighting)
  float upperFade = smoothstep(-0.08, 0.02, dist) * exp(-max(dist, 0.0) * 5.2);
  float crestGlow = exp(-absDist * 6.5);
  float foldBody = mix(crestGlow * 0.55, crestGlow, upperFade) * (u_dark > 0.5 ? 0.28 : 0.14);

  // Razor-crisp vermilion rim light on the fold crest
  float proximityBoost = 1.0 + exp(-dMouse * 3.2) * (0.45 + u_vel * 0.9);
  float rim = exp(-absDist * 28.0) * proximityBoost * (u_dark > 0.5 ? 0.55 : 0.34);

  // Secondary harmonic echo ribbon for architectural depth
  float dist2 = uv.y - (uv.x * -0.26 + wave - 0.17 + 0.04 * sin(uv.x * 2.4 - u_time * 0.15));
  float echo = exp(-abs(dist2) * 14.0) * 0.18 * (u_dark > 0.5 ? 0.85 : 0.55);

  // Precision cursor coordinate crosshair grid masked strictly around pointer
  float grid = 18.0;
  vec2 g = abs(fract(uv * grid - 0.5) - 0.5) / max(fwidth(uv * grid), vec2(0.001));
  float line = 1.0 - min(min(g.x, g.y), 1.0);
  float halo = exp(-dMouse * 4.5);
  float tickAlpha = line * halo * (0.14 + u_vel * 0.16) * (u_dark > 0.5 ? 1.0 : 0.75);

  vec3 baseFold = u_dark > 0.5
    ? vec3(0.88, 0.87, 0.85)
    : vec3(0.14, 0.13, 0.12);

  vec3 tickCol = mix(baseFold, u_accent, 0.35);

  vec3 col = baseFold * (foldBody + echo) + u_accent * rim + tickCol * tickAlpha;
  float maxAlpha = u_dark > 0.5 ? 0.44 : 0.24;
  float rawAlpha = foldBody + echo + rim * 0.78 + tickAlpha;
  float alpha = clamp(rawAlpha, 0.0, maxAlpha);

  if (alpha < 0.002) {
    outColor = vec4(0.0);
    return;
  }

  vec3 premulNorm = col / max(rawAlpha, 0.0001);
  outColor = vec4(clamp(premulNorm, 0.0, 1.0), alpha);
}`;

function parseRgbVar(name: string, fallback: [number, number, number]): [number, number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const parts = raw.split(/\s+/).map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
  }
  return fallback;
}

function applyFallbackGradient(canvas: HTMLCanvasElement) {
  const isDark = document.documentElement.classList.contains("dark");
  canvas.style.backgroundImage = isDark
    ? "radial-gradient(65% 45% at 62% 48%, rgba(255, 82, 42, 0.14), rgba(224, 222, 217, 0.04) 45%, transparent 72%)"
    : "radial-gradient(65% 45% at 62% 48%, rgba(214, 54, 20, 0.08), rgba(36, 33, 30, 0.03) 45%, transparent 72%)";
}

export function InkShaderCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyFallbackGradient(canvas);
      return;
    }

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: "low-power"
    });
    if (!gl) {
      applyFallbackGradient(canvas);
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      applyFallbackGradient(canvas);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      applyFallbackGradient(canvas);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      applyFallbackGradient(canvas);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, "u_time");
    const uRes = gl.getUniformLocation(prog, "u_res");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const uVel = gl.getUniformLocation(prog, "u_vel");
    const uDark = gl.getUniformLocation(prog, "u_dark");
    const uAccent = gl.getUniformLocation(prog, "u_accent");

    let width = 1;
    let height = 1;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    };
    resize();

    let targetX = 0.62;
    let targetY = 0.48;
    let mouseX = 0.62;
    let mouseY = 0.48;
    let velocity = 0;

    let isDark = 1.0;
    let accent: [number, number, number] = [1.0, 0.322, 0.165];

    const syncTheme = () => {
      isDark = document.documentElement.classList.contains("dark") ? 1.0 : 0.0;
      accent = parseRgbVar(
        "--accent",
        isDark > 0.5 ? [1.0, 0.322, 0.165] : [0.839, 0.212, 0.078]
      );
    };
    syncTheme();

    const themeObserver = new MutationObserver(syncTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"]
    });

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = 1.0 - (e.clientY - rect.top) / rect.height;
      const dx = nx - targetX;
      const dy = ny - targetY;
      velocity = Math.min(1.0, velocity + Math.hypot(dx, dy) * 3.5);
      targetX = nx;
      targetY = ny;
    };

    let isVisible = true;
    let rafId = 0;
    const start = performance.now();
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const stopLoop = () => {
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const render = (now: number) => {
      rafId = 0;
      if (!isVisible || document.hidden) return;

      mouseX += (targetX - mouseX) * 0.06;
      mouseY += (targetY - mouseY) * 0.06;
      velocity *= 0.93;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, (now - start) * 0.001);
      gl.uniform2f(uRes, width, height);
      gl.uniform2f(uMouse, mouseX, mouseY);
      gl.uniform1f(uVel, velocity);
      gl.uniform1f(uDark, isDark);
      gl.uniform3f(uAccent, accent[0], accent[1], accent[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      rafId = requestAnimationFrame(render);
    };

    const startLoop = () => {
      if (rafId === 0 && isVisible && !document.hidden) {
        rafId = requestAnimationFrame(render);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible && !document.hidden) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { threshold: 0.01 }
    );
    observer.observe(canvas);

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else if (isVisible) {
        startLoop();
      }
    };

    startLoop();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      stopLoop();
      observer.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
