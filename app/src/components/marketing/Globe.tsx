"use client";
import createGlobe from "cobe";
import { useEffect, useRef } from "react";

const LIME: [number, number, number] = [0.89, 0.95, 0.39];
const PLACES: [number, number][] = [
  [51.5, -0.12], // London
  [6.52, 3.37], // Lagos
  [40.71, -74.0], // New York
  [19.07, 72.87], // Mumbai
  [-33.86, 151.2], // Sydney
  [35.68, 139.69], // Tokyo
  [-23.55, -46.63], // São Paulo
  [25.2, 55.27], // Dubai
];

/** WebGL globe (cobe) with arcs between family members in different places. */
export default function Globe() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const size = canvas.offsetWidth;
    // Phones: half the pixels and samples. The globe is decoration, not worth a hot GPU.
    const small = window.matchMedia("(max-width: 768px)").matches;
    const dpr = small ? 1.5 : Math.min(2, window.devicePixelRatio || 1);
    let phi = 0.4;
    const globe = createGlobe(canvas, {
      devicePixelRatio: dpr,
      width: size * dpr,
      height: size * dpr,
      phi,
      theta: 0.25,
      dark: 0,
      diffuse: 1.1,
      mapSamples: small ? 9000 : 16000,
      mapBrightness: 5,
      mapBaseBrightness: 0.02,
      baseColor: [0.93, 0.93, 0.92],
      markerColor: LIME,
      glowColor: [1, 1, 1],
      markers: PLACES.map((p) => ({ location: p, size: 0.06 })),
      arcs: [
        { from: PLACES[0], to: PLACES[1] },
        { from: PLACES[2], to: PLACES[0] },
        { from: PLACES[3], to: PLACES[7] },
        { from: PLACES[5], to: PLACES[4] },
      ],
      arcColor: [0.55, 0.6, 0.1],
      arcWidth: 0.6,
      arcHeight: 0.25,
    });
    // Spin only while on screen.
    let raf = 0;
    const tick = () => {
      if (!reduce) phi += 0.0025;
      globe.update({ phi });
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (e.isIntersecting) raf = requestAnimationFrame(tick);
    });
    io.observe(canvas);
    globe.update({ phi });
    canvas.style.opacity = "1";
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      globe.destroy();
    };
  }, []);
  return <canvas ref={ref} className="aspect-square w-full opacity-0 transition-opacity duration-1000" aria-hidden="true" />;
}
