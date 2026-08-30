import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { generatePiecePath, CELL_SIZE, TAB_SIZE, PIECE_FILLS, type PuzzlePieceData } from "@/lib/puzzleShapes";

interface PuzzlePieceGridProps {
  pieces: PuzzlePieceData[];
  rows: number;
  cols: number;
  coverImageUrl?: string;
  activePieceIndex: number | null;
  onPieceClick: (index: number) => void;
}

export function PuzzlePieceGrid({
  pieces, rows, cols, coverImageUrl, activePieceIndex, onPieceClick,
}: PuzzlePieceGridProps) {
  const [uid] = useState(() => `pz-${Math.random().toString(36).slice(2, 8)}`);

  const totalW = cols * CELL_SIZE;
  const totalH = rows * CELL_SIZE;

  const paths = useMemo(
    () => pieces.map((p) => {
      const r = Math.floor(p.index / cols);
      const c = p.index % cols;
      return generatePiecePath(r, c, rows, cols);
    }),
    [pieces.length, rows, cols]
  );

  return (
    <div className="relative w-full mx-auto">
      <svg
        viewBox={`${-TAB_SIZE} ${-TAB_SIZE} ${totalW + TAB_SIZE * 2} ${totalH + TAB_SIZE * 2}`}
        className="relative w-full h-auto select-none"
        style={{ filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.08))" }}
      >
        <defs>
          {pieces.map((piece, i) => (
            <clipPath key={`${uid}-c-${piece.index}`} id={`${uid}-clip-${piece.index}`}>
              <path d={paths[i]} />
            </clipPath>
          ))}
          {PIECE_FILLS.map((color, i) => (
            <linearGradient key={`${uid}-fill-${i}`} id={`${uid}-fill-${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.15" />
              <stop offset="100%" stopColor={color} stopOpacity="0.25" />
            </linearGradient>
          ))}
          {PIECE_FILLS.map((color, i) => (
            <linearGradient key={`${uid}-solved-${i}`} id={`${uid}-solved-${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.85" />
              <stop offset="100%" stopColor={color} stopOpacity="1" />
            </linearGradient>
          ))}
        </defs>

        {pieces.map((piece, i) => {
          const r = Math.floor(piece.index / cols);
          const c = piece.index % cols;
          const x = c * CELL_SIZE;
          const y = r * CELL_SIZE;
          const isActive = activePieceIndex === piece.index;
          const colorIdx = piece.index % PIECE_FILLS.length;

          return (
            <g
              key={piece.index}
              onClick={() => !piece.solved && onPieceClick(piece.index)}
              style={{ cursor: piece.solved ? "default" : "pointer" }}
            >
              <g clipPath={`url(#${uid}-clip-${piece.index})`}>
                {piece.solved ? (
                  <motion.g
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.4 }}
                    style={{ transformOrigin: `${x + CELL_SIZE / 2}px ${y + CELL_SIZE / 2}px` }}
                  >
                    {coverImageUrl ? (
                      <image
                        href={coverImageUrl}
                        x={0} y={0}
                        width={totalW} height={totalH}
                        preserveAspectRatio="xMidYMid slice"
                      />
                    ) : (
                      <>
                        <rect
                          x={x - TAB_SIZE} y={y - TAB_SIZE}
                          width={CELL_SIZE + TAB_SIZE * 2} height={CELL_SIZE + TAB_SIZE * 2}
                          fill={`url(#${uid}-solved-${colorIdx})`}
                        />
                        <text
                          x={x + CELL_SIZE / 2} y={y + CELL_SIZE / 2 - 4}
                          textAnchor="middle" dominantBaseline="middle"
                          fontSize={CELL_SIZE * 0.25} style={{ fill: "#fff" }} fontWeight="bold"
                        >
                          ✓
                        </text>
                        <text
                          x={x + CELL_SIZE / 2} y={y + CELL_SIZE / 2 + 14}
                          textAnchor="middle" dominantBaseline="middle"
                          fontSize={CELL_SIZE * 0.1} style={{ fill: "rgba(255,255,255,0.85)" }}
                          fontWeight="500"
                        >
                          {piece.word.word.length > 8 ? piece.word.word.slice(0, 7) + "…" : piece.word.word}
                        </text>
                      </>
                    )}
                  </motion.g>
                ) : (
                  <>
                    <rect
                      x={x - TAB_SIZE} y={y - TAB_SIZE}
                      width={CELL_SIZE + TAB_SIZE * 2} height={CELL_SIZE + TAB_SIZE * 2}
                      fill={isActive ? PIECE_FILLS[colorIdx] : `url(#${uid}-fill-${colorIdx})`}
                      fillOpacity={isActive ? 0.15 : 1}
                    />
                    {/* Number */}
                    <text
                      x={x + 14} y={y + 16}
                      textAnchor="middle" dominantBaseline="middle"
                      fontSize={11} fontWeight="700"
                      style={{ fill: PIECE_FILLS[colorIdx] }}
                    >
                      {piece.index + 1}
                    </text>
                    {/* Translation - centered, truncated safely */}
                    <text
                      x={x + CELL_SIZE / 2} y={y + CELL_SIZE / 2}
                      textAnchor="middle" dominantBaseline="middle"
                      fontSize={CELL_SIZE * 0.11}
                      fontWeight="600"
                      style={{ fill: isActive ? PIECE_FILLS[colorIdx] : "hsl(var(--foreground))" }}
                    >
                      {piece.word.translation.length > 12
                        ? piece.word.translation.slice(0, 11) + "…"
                        : piece.word.translation}
                    </text>
                  </>
                )}
              </g>

              {/* Outline */}
              <path
                d={paths[i]}
                fill="none"
                strokeWidth={isActive ? 2.5 : piece.solved ? 0.5 : 1}
                strokeLinejoin="round"
                style={{
                  stroke: isActive
                    ? PIECE_FILLS[colorIdx]
                    : piece.solved
                      ? "hsl(var(--primary) / 0.15)"
                      : "hsl(var(--border))",
                  transition: "stroke 0.2s, stroke-width 0.2s",
                }}
              />

              {isActive && (
                <motion.path
                  d={paths[i]}
                  fill="none"
                  strokeWidth={4}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0.15, 0.35, 0.15] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                  style={{ stroke: PIECE_FILLS[colorIdx] }}
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
