import React, { useState } from 'react';
import type { Chess, Move, Square } from 'chess.js';
import type { PlayerColor } from '../types/game';
import { PIECE_META } from '../engine/mathGenerator';
import { ChessPiece } from './ChessPiece';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

interface ChessBoardProps {
  chess: Chess;
  orientation: PlayerColor;
  selectedSquare: Square | null;
  legalMoves: Move[];
  lastMove: { from: Square; to: Square } | null;
  pendingHighlight: { from: Square; to: Square } | null;
  checkSquare: Square | null;
  disabled: boolean;
  onSquareClick: (square: Square) => void;
  onDropMove: (from: Square, to: Square) => void;
}

export const ChessBoard: React.FC<ChessBoardProps> = ({
  chess,
  orientation,
  selectedSquare,
  legalMoves,
  lastMove,
  pendingHighlight,
  checkSquare,
  disabled,
  onSquareClick,
  onDropMove,
}) => {
  const [dragFrom, setDragFrom] = useState<Square | null>(null);
  const [dragOver, setDragOver] = useState<Square | null>(null);

  const displayRanks = orientation === 'w' ? RANKS : [...RANKS].reverse();
  const displayFiles = orientation === 'w' ? FILES : [...FILES].reverse();

  const legalTargets = new Map<Square, Move>();
  for (const m of legalMoves) {
    legalTargets.set(m.to, m);
  }

  const selectedPiece = selectedSquare ? chess.get(selectedSquare) : null;
  const activeTurn = chess.turn();

  return (
    <div className="board-shell">
      <div
        className={`chess-board ${disabled ? 'board-disabled' : ''}`}
        role="grid"
        aria-label="Tabuleiro de Xadrez Matemático"
      >
        {displayRanks.map((rank, rIdx) =>
          displayFiles.map((file, cIdx) => {
            const square = `${file}${rank}` as Square;
            const fileIdx = FILES.indexOf(file);
            const rankNum = Number.parseInt(rank, 10);
            const isLight = (fileIdx + rankNum) % 2 === 1;

            const piece = chess.get(square);
            const isSelected = selectedSquare === square;
            const legalMove = legalTargets.get(square);
            const isLastFrom = lastMove?.from === square;
            const isLastTo = lastMove?.to === square;
            const isPendingFrom = pendingHighlight?.from === square;
            const isPendingTo = pendingHighlight?.to === square;
            const isCheck = checkSquare === square;
            const isDragOver = dragOver === square;

            const canDrag =
              !disabled && piece !== undefined && piece !== null && piece.color === activeTurn;

            const showRankCoord = cIdx === 0;
            const showFileCoord = rIdx === 7;

            const classes = [
              'board-square',
              isLight ? 'sq-light' : 'sq-dark',
              isSelected ? 'sq-selected' : '',
              isLastFrom || isLastTo ? 'sq-last-move' : '',
              isPendingFrom || isPendingTo ? 'sq-pending' : '',
              isCheck ? 'sq-check' : '',
              isDragOver ? 'sq-drag-over' : '',
              legalMove ? 'sq-legal' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={square}
                type="button"
                className={classes}
                onClick={() => onSquareClick(square)}
                onDragOver={(e) => {
                  if (dragFrom && !disabled) {
                    e.preventDefault();
                    if (dragOver !== square) setDragOver(square);
                  }
                }}
                onDragLeave={() => {
                  if (dragOver === square) setDragOver(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const from =
                    (e.dataTransfer.getData('text/plain') as Square) || dragFrom;
                  setDragFrom(null);
                  setDragOver(null);
                  if (from && from !== square && !disabled) {
                    onDropMove(from, square);
                  }
                }}
                aria-label={`Casa ${square}${
                  piece
                    ? `, ${PIECE_META[piece.type].name} ${
                        piece.color === 'w' ? 'branco' : 'preto'
                      }`
                    : ''
                }`}
              >
                {showRankCoord && (
                  <span className="coord coord-rank">{rank}</span>
                )}
                {showFileCoord && (
                  <span className="coord coord-file">{file}</span>
                )}

                {legalMove && !piece && <span className="legal-dot" />}
                {legalMove && piece && <span className="legal-capture-ring" />}

                {piece && (
                  <div
                    className={`piece-wrapper ${canDrag ? 'piece-draggable' : ''} ${
                      dragFrom === square ? 'piece-dragging' : ''
                    }`}
                    draggable={canDrag}
                    onDragStart={(e) => {
                      if (!canDrag) {
                        e.preventDefault();
                        return;
                      }
                      setDragFrom(square);
                      e.dataTransfer.setData('text/plain', square);
                      e.dataTransfer.effectAllowed = 'move';
                      if (selectedSquare !== square) {
                        onSquareClick(square);
                      }
                    }}
                    onDragEnd={() => {
                      setDragFrom(null);
                      setDragOver(null);
                    }}
                  >
                    <ChessPiece type={piece.type} color={piece.color} />
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      {selectedPiece && !disabled && (
        <div className="selected-piece-hint">
          <span
            className="tier-dot"
            style={{ backgroundColor: PIECE_META[selectedPiece.type].badgeColor }}
          />
          <span>
            <strong>{PIECE_META[selectedPiece.type].name}</strong> selecionado —
            desafio <strong>{PIECE_META[selectedPiece.type].tierLabel}</strong>{' '}
            ({legalMoves.length}{' '}
            {legalMoves.length === 1 ? 'lance possível' : 'lances possíveis'})
          </span>
        </div>
      )}
    </div>
  );
};
