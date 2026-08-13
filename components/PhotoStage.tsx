'use client';

import { useCallback, useEffect, useRef } from 'react';

import { clamp, type Transform } from '@/lib/image';
import { apertureWidth, outputSize, renderToCanvas, type Config } from '@/lib/render';

/**
 * The live preview.
 *
 * Renders straight into a canvas on every config change, coalesced to one
 * animation frame, and lets the photo be dragged and pinched directly on the
 * artwork. Auto-framing gets it right most of the time; this is the escape
 * hatch for the times it doesn't, without ever sending anyone to a crop screen.
 */

type Props = {
  config: Config;
  activeIndex: number;
  onTransform: (index: number, transform: Transform) => void;
  onReady?: (canvas: HTMLCanvasElement) => void;
  interactive: boolean;
};

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 4;

export default function PhotoStage({
  config,
  activeIndex,
  onTransform,
  onReady,
  interactive,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);

  // Live pointer bookkeeping. Refs, not state: these change on every pointer
  // event and must never trigger a React render of their own.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ transform: Transform; distance: number; cx: number; cy: number } | null>(
    null,
  );

  const configRef = useRef(config);
  configRef.current = config;

  /* ---- draw ---- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      try {
        renderToCanvas(canvas, config);
        onReady?.(canvas);
      } catch (error) {
        console.error('[render] failed', error);
      }
    });

    return () => cancelAnimationFrame(frameRef.current);
  }, [config, onReady]);

  /* ---- gestures ---- */

  /** CSS pixels → aperture-widths, the unit `Transform.pan*` is stored in. */
  const toPanUnits = useCallback((deltaPx: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return 0;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return 0;
    const outputPx = deltaPx * (outputSize(configRef.current).w / rect.width);
    return outputPx / apertureWidth(configRef.current);
  }, []);

  const activePerson = config.people[activeIndex];
  const canDrag = interactive && Boolean(activePerson?.photo);

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDrag) return;
    (event.target as Element).setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const points = [...pointers.current.values()];
    gesture.current = {
      transform: { ...(activePerson?.transform ?? { zoom: 1, panX: 0, panY: 0 }) },
      distance: points.length === 2 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0,
      cx: points.length === 2 ? (points[0].x + points[1].x) / 2 : event.clientX,
      cy: points.length === 2 ? (points[0].y + points[1].y) / 2 : event.clientY,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDrag || !pointers.current.has(event.pointerId) || !gesture.current) return;
    event.preventDefault();
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const points = [...pointers.current.values()];
    const start = gesture.current;

    if (points.length >= 2) {
      // Pinch: scale from the distance ratio, pan from the midpoint drift.
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const cx = (points[0].x + points[1].x) / 2;
      const cy = (points[0].y + points[1].y) / 2;
      if (start.distance > 0) {
        onTransform(activeIndex, {
          zoom: clamp(start.transform.zoom * (distance / start.distance), MIN_ZOOM, MAX_ZOOM),
          panX: start.transform.panX + toPanUnits(cx - start.cx),
          panY: start.transform.panY + toPanUnits(cy - start.cy),
        });
      }
      return;
    }

    onTransform(activeIndex, {
      ...start.transform,
      panX: start.transform.panX + toPanUnits(event.clientX - start.cx),
      panY: start.transform.panY + toPanUnits(event.clientY - start.cy),
    });
  };

  const endPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(event.pointerId);
    // Re-seed the gesture so lifting one finger mid-pinch doesn't jump the photo.
    if (pointers.current.size > 0 && activePerson) {
      const points = [...pointers.current.values()];
      gesture.current = {
        transform: { ...activePerson.transform },
        distance: points.length === 2 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0,
        cx: points.length === 2 ? (points[0].x + points[1].x) / 2 : points[0].x,
        cy: points.length === 2 ? (points[0].y + points[1].y) / 2 : points[0].y,
      };
    } else {
      gesture.current = null;
    }
  };

  const onWheel = (event: React.WheelEvent<HTMLCanvasElement>) => {
    if (!canDrag) return;
    event.preventDefault();
    const current = activePerson!.transform;
    onTransform(activeIndex, {
      ...current,
      zoom: clamp(current.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08), MIN_ZOOM, MAX_ZOOM),
    });
  };

  /** Arrow keys nudge, +/- zoom — the whole gesture set without a pointer. */
  const onKeyDown = (event: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!canDrag) return;
    const current = activePerson!.transform;
    const step = event.shiftKey ? 0.05 : 0.015;
    const moves: Record<string, Partial<Transform>> = {
      ArrowLeft: { panX: current.panX - step },
      ArrowRight: { panX: current.panX + step },
      ArrowUp: { panY: current.panY - step },
      ArrowDown: { panY: current.panY + step },
      '+': { zoom: clamp(current.zoom * 1.08, MIN_ZOOM, MAX_ZOOM) },
      '=': { zoom: clamp(current.zoom * 1.08, MIN_ZOOM, MAX_ZOOM) },
      '-': { zoom: clamp(current.zoom / 1.08, MIN_ZOOM, MAX_ZOOM) },
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    onTransform(activeIndex, { ...current, ...move });
  };

  const { w, h } = outputSize(config);

  return (
    <canvas
      ref={canvasRef}
      width={w}
      height={h}
      role="img"
      tabIndex={canDrag ? 0 : -1}
      aria-label={
        activePerson?.photo
          ? 'Your HH Goa graphic. Drag to reposition the photo, pinch or use +/- to zoom, arrow keys to nudge.'
          : 'Preview of your HH Goa graphic. Add a photo to begin.'
      }
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onWheel={onWheel}
      onKeyDown={onKeyDown}
      className={[
        'block h-auto w-full max-w-full rounded-xl shadow-2xl select-none',
        canDrag ? 'cursor-grab touch-none active:cursor-grabbing' : '',
      ].join(' ')}
      // Sits above the fold on mobile and is the point of the page.
      style={{ contentVisibility: 'auto' }}
    />
  );
}
