import React, { useEffect, useMemo } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

export type HeatmapMode = 'all' | 'construction' | 'permits';

export interface HeatmapPoint {
  lat: number;
  lng: number;
  intensity: number; // 0.05 .. 1.0
  kind: 'construction' | 'permit' | 'saved_plot';
}

interface HeatmapCanvasLayerProps {
  points: HeatmapPoint[];
  visible: boolean;
  opacity?: number; // 0..1
  baseRadiusPx?: number;
}

/**
 * Builds a 256-entry RGBA lookup table matching Al-Bunyan's
 * Turquoise (#22D3EE) -> Sky -> Rose Pink -> Rose Red (#F43F5E / #E11D48) thermal gradient.
 */
function buildColorLut(): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Uint8ClampedArray(256 * 4);

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, 'rgba(34, 211, 238, 0.0)');
  grad.addColorStop(0.22, 'rgba(34, 211, 238, 0.55)'); // #22D3EE Turquoise
  grad.addColorStop(0.45, 'rgba(14, 165, 233, 0.72)'); // Sky Blue
  grad.addColorStop(0.68, 'rgba(236, 72, 153, 0.85)'); // Hot Pink
  grad.addColorStop(0.86, 'rgba(244, 63, 94, 0.94)');  // #F43F5E Rose Red
  grad.addColorStop(1.0, 'rgba(225, 29, 72, 1.0)');    // #E11D48 Deep Rose

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 1);
  return ctx.getImageData(0, 0, 256, 1).data;
}

/**
 * Zero-dependency HTML5 Canvas heatmap layer rendered inside a dedicated
 * non-interactive Leaflet pane so markers, polygons, and popups remain clickable.
 */
export const HeatmapCanvasLayer: React.FC<HeatmapCanvasLayerProps> = ({
  points,
  visible,
  opacity = 0.72,
  baseRadiusPx = 34,
}) => {
  const map = useMap();
  const colorLut = useMemo(() => buildColorLut(), []);

  useEffect(() => {
    if (!visible) return;

    const PANE_NAME = 'albunyanHeatmapPane';
    if (!map.getPane(PANE_NAME)) {
      const pane = map.createPane(PANE_NAME);
      pane.style.zIndex = '350';
      pane.style.pointerEvents = 'none';
    }
    const pane = map.getPane(PANE_NAME)!;

    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.pointerEvents = 'none';
    canvas.style.opacity = String(opacity);
    pane.appendChild(canvas);

    // Offscreen reusable brush & grayscale accumulator
    const shadowCanvas = document.createElement('canvas');
    const shadowCtx = shadowCanvas.getContext('2d', { willReadFrequently: true });

    const draw = () => {
      const size = map.getSize();
      const width = Math.max(1, Math.floor(size.x));
      const height = Math.max(1, Math.floor(size.y));
      const topLeft = map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(canvas, topLeft);

      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        shadowCanvas.width = width;
        shadowCanvas.height = height;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx || !shadowCtx) return;

      ctx.clearRect(0, 0, width, height);
      shadowCtx.clearRect(0, 0, width, height);

      if (points.length === 0) return;

      const zoom = map.getZoom();
      // Scale radius smoothly with zoom level so hotspots read nicely at both emirate and district levels
      const radius = Math.max(18, Math.min(72, baseRadiusPx * Math.pow(1.12, zoom - 11)));

      // Reusable radial alpha brush
      const brush = document.createElement('canvas');
      const d = Math.ceil(radius * 2);
      brush.width = d;
      brush.height = d;
      const bCtx = brush.getContext('2d');
      if (!bCtx) return;

      const bGrad = bCtx.createRadialGradient(radius, radius, 0, radius, radius, radius);
      bGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      bGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.42)');
      bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(0, 0, d, d);

      // Stamp points onto grayscale accumulator canvas
      for (const pt of points) {
        if (!Number.isFinite(pt.lat) || !Number.isFinite(pt.lng)) continue;
        const containerPt = map.latLngToContainerPoint([pt.lat, pt.lng]);
        if (
          containerPt.x < -radius ||
          containerPt.y < -radius ||
          containerPt.x > width + radius ||
          containerPt.y > height + radius
        ) {
          continue;
        }
        shadowCtx.globalAlpha = Math.max(0.08, Math.min(1, pt.intensity));
        shadowCtx.drawImage(brush, containerPt.x - radius, containerPt.y - radius);
      }

      // Colorize accumulated alpha values through our LUT
      const imgData = shadowCtx.getImageData(0, 0, width, height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3];
        if (alpha === 0) continue;
        const lutOffset = alpha * 4;
        data[i] = colorLut[lutOffset];
        data[i + 1] = colorLut[lutOffset + 1];
        data[i + 2] = colorLut[lutOffset + 2];
        data[i + 3] = Math.min(255, Math.round(colorLut[lutOffset + 3] * 0.92));
      }

      ctx.putImageData(imgData, 0, 0);
    };

    draw();
    map.on('moveend zoomend resize', draw);

    return () => {
      map.off('moveend zoomend resize', draw);
      if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    };
  }, [map, points, visible, opacity, baseRadiusPx, colorLut]);

  return null;
};
