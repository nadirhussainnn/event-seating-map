"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { VenueData, Seat as SeatType } from "@/types/venue";
import { useToast } from "@/components/ToastProvider";

interface SeatMapProps {
  venueData: VenueData;
}

const SECTION_PADDING = 20;
const SECTION_SPACING_X = 100;
const SECTION_SPACING_Y = 100;
const CULL_MARGIN = 80;

export default function CanvasSeatMap({ venueData }: SeatMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toast = useToast();

  const [viewBox, setViewBox] = useState({
    x: 0,
    y: 0,
    w: venueData.map.width,
    h: venueData.map.height,
  });

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sectionOffsets, setSectionOffsets] = useState<
    Record<string, { x: number; y: number }>
  >({});

  const [focusedSeatId, setFocusedSeatId] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Get all seats in a flat array with their positions
    const allSeatsFlat = venueData.sections.flatMap((section) => {
      const offset = sectionOffsets[section.id] || { x: 0, y: 0 };
      return section.rows.flatMap((row) =>
        row.seats.map((seat) => ({
          ...seat,
          sectionLabel: section.label ?? section.id,
          renderX: seat.x + offset.x,
          renderY: seat.y + offset.y,
        }))
      );
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!focusedSeatId) return;

      const currentSeat = allSeatsFlat.find((s) => s.id === focusedSeatId);
      if (!currentSeat) return;

      let candidates: (typeof currentSeat)[] = [];

      // Find closest seat in the direction
      switch (e.key) {
        case "ArrowUp":
          candidates = allSeatsFlat.filter(
            (s) => s.renderY < currentSeat.renderY
          );
          candidates.sort(
            (a, b) =>
              Math.hypot(
                a.renderX - currentSeat.renderX,
                a.renderY - currentSeat.renderY
              ) -
              Math.hypot(
                b.renderX - currentSeat.renderX,
                b.renderY - currentSeat.renderY
              )
          );
          break;
        case "ArrowDown":
          candidates = allSeatsFlat.filter(
            (s) => s.renderY > currentSeat.renderY
          );
          candidates.sort(
            (a, b) =>
              Math.hypot(
                a.renderX - currentSeat.renderX,
                a.renderY - currentSeat.renderY
              ) -
              Math.hypot(
                b.renderX - currentSeat.renderX,
                b.renderY - currentSeat.renderY
              )
          );
          break;
        case "ArrowLeft":
          candidates = allSeatsFlat.filter(
            (s) => s.renderX < currentSeat.renderX
          );
          candidates.sort(
            (a, b) =>
              Math.hypot(
                a.renderX - currentSeat.renderX,
                a.renderY - currentSeat.renderY
              ) -
              Math.hypot(
                b.renderX - currentSeat.renderX,
                b.renderY - currentSeat.renderY
              )
          );
          break;
        case "ArrowRight":
          candidates = allSeatsFlat.filter(
            (s) => s.renderX > currentSeat.renderX
          );
          candidates.sort(
            (a, b) =>
              Math.hypot(
                a.renderX - currentSeat.renderX,
                a.renderY - currentSeat.renderY
              ) -
              Math.hypot(
                b.renderX - currentSeat.renderX,
                b.renderY - currentSeat.renderY
              )
          );
          break;
        case "Enter":
        case " ":
          if (
            currentSeat.status === "available" ||
            currentSeat.status === "held"
          ) {
            setSelectedIds((prev) =>
              prev.includes(currentSeat.id)
                ? prev.filter((id) => id !== currentSeat.id)
                : prev.length < 8
                ? [...prev, currentSeat.id]
                : prev
            );
          }
          return;
      }

      if (candidates.length > 0) {
        setFocusedSeatId(candidates[0].id);

        setViewBox((vb) => {
          const margin = 40;
          const x = Math.min(
            Math.max(candidates[0].renderX - vb.w / 2, 0),
            venueData.map.width - vb.w
          );
          const y = Math.min(
            Math.max(candidates[0].renderY - vb.h / 2, 0),
            venueData.map.height - vb.h
          );
          return { ...vb, x, y };
        });
      }
    };

    canvas.addEventListener("keydown", handleKeyDown);
    return () => canvas.removeEventListener("keydown", handleKeyDown);
  }, [focusedSeatId, venueData.sections, sectionOffsets]);

  useEffect(() => {
    const canvas = canvasRef.current;
    canvas?.focus();
  }, []);

  // Compute section offsets
  useEffect(() => {
    const offsets: Record<string, { x: number; y: number }> = {};
    let cursorX = 0;
    let cursorY = 0;
    let rowHeight = 0;
    const CANVAS_WIDTH = 1000;

    venueData.sections.forEach((section) => {
      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      section.rows.forEach((row) =>
        row.seats.forEach((s) => {
          minX = Math.min(minX, s.x);
          minY = Math.min(minY, s.y);
          maxX = Math.max(maxX, s.x);
          maxY = Math.max(maxY, s.y);
        })
      );

      const width = maxX - minX + SECTION_PADDING * 2;
      const height = maxY - minY + SECTION_PADDING * 2;

      if (cursorX + width > CANVAS_WIDTH) {
        cursorX = 0;
        cursorY += rowHeight + SECTION_SPACING_Y;
        rowHeight = 0;
      }

      offsets[section.id] = {
        x: cursorX - minX + SECTION_PADDING,
        y: cursorY - minY + SECTION_PADDING,
      };

      cursorX += width + SECTION_SPACING_X;
      rowHeight = Math.max(rowHeight, height);
    });

    setSectionOffsets(offsets);
  }, [venueData.sections]);

  useEffect(() => {
    localStorage.setItem("seatSelection", JSON.stringify(selectedIds));
  }, [selectedIds]);

  const getSeatDetails = (seatId: string) => {
    for (const sec of venueData.sections) {
      for (const row of sec.rows) {
        const seat = row.seats.find((s) => s.id === seatId);
        if (seat) return { ...seat, sectionLabel: sec.label ?? sec.id };
      }
    }
    return null;
  };

  const subtotal = selectedIds.reduce((acc, id) => {
    const seat = getSeatDetails(id);
    return acc + (seat?.priceTier ?? 0);
  }, 0);

  // Convert client coords to canvas coordinates
  const clientToCanvas = useCallback(
    (clientX: number, clientY: number, canvas: HTMLCanvasElement) => {
      const rect = canvas.getBoundingClientRect();
      const px = (clientX - rect.left) / rect.width;
      const py = (clientY - rect.top) / rect.height;
      return {
        x: viewBox.x + px * viewBox.w,
        y: viewBox.y + py * viewBox.h,
      };
    },
    [viewBox]
  );

  // Zoom
  const onWheel = useCallback(
    (e: React.WheelEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;

      const zoomFactor = Math.exp(e.deltaY * 0.0012);
      const coords = clientToCanvas(e.clientX, e.clientY, canvas);
      if (!coords) return;

      setViewBox((vb) => {
        const newW = vb.w * zoomFactor;
        const newH = vb.h * zoomFactor;
        const newX = coords.x - (coords.x - vb.x) * (newW / vb.w);
        const newY = coords.y - (coords.y - vb.y) * (newH / vb.h);

        const minW = Math.max(200, venueData.map.width * 0.05);
        const maxW = venueData.map.width * 4;

        return {
          x: Math.min(
            Math.max(newX, -venueData.map.width * 2),
            venueData.map.width * 2
          ),
          y: Math.min(
            Math.max(newY, -venueData.map.height * 2),
            venueData.map.height * 2
          ),
          w: Math.min(Math.max(newW, minW), maxW),
          h: Math.min(
            Math.max(newH, minW * (vb.h / vb.w)),
            maxW * (vb.h / vb.w)
          ),
        };
      });
    },
    [clientToCanvas, venueData.map.width, venueData.map.height]
  );

  const draggingRef = useRef<{
    startX: number;
    startY: number;
    startVB: typeof viewBox;
  } | null>(null);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.setPointerCapture(e.pointerId);
      draggingRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        startVB: { ...viewBox },
      };
    },
    [viewBox]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const drag = draggingRef.current;
      if (!drag) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dx = ((e.clientX - drag.startX) / rect.width) * viewBox.w;
      const dy = ((e.clientY - drag.startY) / rect.height) * viewBox.h;
      setViewBox((vb) => ({
        ...vb,
        x: drag.startVB.x - dx,
        y: drag.startVB.y - dy,
      }));
    },
    [viewBox.h, viewBox.w]
  );

  const onPointerUpOrCancel = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      draggingRef.current = null;
      try {
        (e.target as Element).releasePointerCapture?.(e.pointerId);
      } catch {}
    },
    []
  );

  const onCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const canvasCoords = clientToCanvas(e.clientX, e.clientY, canvas);
      if (!canvasCoords) return;

      for (const section of venueData.sections) {
        const offset = sectionOffsets[section.id];
        if (!offset) continue;
        for (const row of section.rows) {
          for (const seat of row.seats) {
            const sx = seat.x + offset.x;
            const sy = seat.y + offset.y;
            const seatSize = 20;
            if (
              canvasCoords.x >= sx - seatSize / 2 &&
              canvasCoords.x <= sx + seatSize / 2 &&
              canvasCoords.y >= sy - seatSize / 2 &&
              canvasCoords.y <= sy + seatSize / 2
            ) {
              if (seat.status !== "available" && seat.status !== "held") {
                toast.add({
                  title: "Cannot select",
                  description: `Seat ${seat.id} is ${seat.status}`,
                });
                return;
              }

              setSelectedIds((prev) => {
                if (prev.includes(seat.id))
                  return prev.filter((id) => id !== seat.id);
                if (prev.length >= 8) {
                  toast.add({
                    title: "Selection limit",
                    description: "You can select up to 8 seats.",
                  });
                  return prev;
                }
                return [...prev, seat.id];
              });

              // Update focused seat for keyboard
              setFocusedSeatId(seat.id);
              return;
            }
          }
        }
      }
    },
    [venueData.sections, sectionOffsets, toast, clientToCanvas]
  );

  // Draw canvas using devicePixelRatio
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);

    const draw = () => {
      ctx.clearRect(0, 0, rect.width, rect.height);
      ctx.save();

      const scaleX = rect.width / viewBox.w;
      const scaleY = rect.height / viewBox.h;
      ctx.scale(scaleX, scaleY);
      ctx.translate(-viewBox.x, -viewBox.y);

      for (const section of venueData.sections) {
        const offset = sectionOffsets[section.id];
        if (!offset) continue;

        let minX = Infinity,
          minY = Infinity,
          maxX = -Infinity,
          maxY = -Infinity;
        section.rows.forEach((row) =>
          row.seats.forEach((s) => {
            const x = s.x + offset.x;
            const y = s.y + offset.y;
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
          })
        );

        // Section border
        const boxPadding = 10;
        ctx.strokeStyle = "#0ea5e9";
        ctx.lineWidth = 2;
        ctx.strokeRect(
          minX - boxPadding,
          minY - boxPadding,
          maxX - minX + boxPadding * 2,
          maxY - minY + boxPadding * 2
        );

        // Section label
        ctx.fillStyle = "#0ea5e9";
        ctx.font = "16px Inter, sans-serif";
        ctx.fillText(section.label ?? section.id, minX, minY - 5);

        // Draw seats with culling
        for (const row of section.rows) {
          for (const seat of row.seats) {
            const sx = seat.x + offset.x;
            const sy = seat.y + offset.y;

            if (
              sx < viewBox.x - CULL_MARGIN ||
              sx > viewBox.x + viewBox.w + CULL_MARGIN
            )
              continue;
            if (
              sy < viewBox.y - CULL_MARGIN ||
              sy > viewBox.y + viewBox.h + CULL_MARGIN
            )
              continue;

            const size = 20;
            ctx.fillStyle = selectedIds.includes(seat.id)
              ? "#f59e0b"
              : seat.status === "available"
              ? "#10b981"
              : seat.status === "reserved"
              ? "#facc15"
              : seat.status === "sold"
              ? "#ef4444"
              : "#94a3b8";

            ctx.beginPath();
            ctx.arc(sx, sy, size / 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (focusedSeatId) {
        for (const section of venueData.sections) {
          const offset = sectionOffsets[section.id];
          if (!offset) continue;
          for (const row of section.rows) {
            for (const seat of row.seats) {
              if (seat.id === focusedSeatId) {
                const sx = seat.x + offset.x;
                const sy = seat.y + offset.y;
                ctx.strokeStyle = "#2563eb"; // blue outline for focus
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(sx, sy, 12, 0, Math.PI * 2);
                ctx.stroke();
              }
            }
          }
        }
      }
      ctx.restore();
    };

    draw();
  }, [venueData.sections, viewBox, sectionOffsets, selectedIds]);

  return (
    <div className="flex w-full h-full gap-4 flex-wrap md:flex-nowrap">
      {/* Canvas container */}
      <div className="flex-1 bg-white rounded-md shadow-sm overflow-hidden relative min-h-[300px]">
        {" "}
        <canvas
          ref={canvasRef}
          tabIndex={0}
          style={{ width: "100%", height: "100%" }}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUpOrCancel}
          onPointerCancel={onPointerUpOrCancel}
          onClick={onCanvasClick}
        />
      </div>

      {/* Side panel */}
      <aside className="w-full md:w-[320px]">
        {" "}
        <div className="p-4 bg-white rounded-md shadow-sm">
          <h3 className="text-lg font-medium mb-2">
            Selection ({selectedIds.length})
          </h3>
          <div className="space-y-2 overflow-auto">
            {selectedIds.length === 0 ? (
              <div className="text-sm text-slate-500">No seats selected</div>
            ) : (
              <>
                {/* Side panel */}
                <aside style={{ width: 320 }}>
                  <div className="p-4 bg-white rounded-md shadow-sm">
                    <div className="text-sm text-slate-600 mb-3">
                      Seats loaded:{" "}
                      {venueData.sections.reduce(
                        (acc, sec) =>
                          acc +
                          sec.rows.reduce(
                            (rAcc, row) => rAcc + row.seats.length,
                            0
                          ),
                        0
                      )}
                    </div>

                    {selectedIds.length === 0 ? (
                      <div className="text-sm text-slate-500">
                        No seats selected
                      </div>
                    ) : (
                      <div>
                        <h3 className="text-lg font-medium mb-2">
                          Selection ({selectedIds.length}/8) • Subtotal: $
                          {subtotal.toFixed(2)}
                        </h3>

                        <ul className="text-sm max-h-[360px] overflow-auto">
                          {selectedIds.map((id) => {
                            // Find seat info
                            let s: SeatType | undefined;
                            let sectionLabel = "";
                            venueData.sections.some((sec) => {
                              for (const row of sec.rows) {
                                const seat = row.seats.find(
                                  (seat) => seat.id === id
                                );
                                if (seat) {
                                  s = seat;
                                  sectionLabel = sec.label ?? sec.id;
                                  return true;
                                }
                              }
                              return false;
                            });

                            return (
                              <li
                                key={id}
                                className="flex justify-between py-1"
                              >
                                <div>
                                  <div className="font-medium">{id}</div>
                                  <div className="text-xs text-slate-500">
                                    {sectionLabel} • col {s?.col}
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    <div className="mt-4 flex gap-2">
                      <button
                        onClick={() => setSelectedIds([])}
                        className="px-3 py-1 bg-red-500 text-white rounded"
                        disabled={selectedIds.length === 0}
                      >
                        Clear
                      </button>

                      <div className="mt-2 flex gap-2">
                        <button
                          onClick={() => {
                            toast.add({
                              title: "Checkout",
                              description: `Proceeding with ${
                                selectedIds.length
                              } seats, subtotal: $${subtotal.toFixed(2)}`,
                            });
                          }}
                          className="px-3 py-1 bg-green-500 text-white rounded"
                          disabled={selectedIds.length === 0}
                        >
                          Checkout
                        </button>
                      </div>
                    </div>
                  </div>
                </aside>
              </>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
