// =============================================
// BOARD.JS — Chess Board Rendering & Interaction
// =============================================

const Board = (() => {
    const boardEl = document.getElementById('chess-board');
    let squares = [];
    let orientation = 'white'; // 'white' = white at bottom
    let selectedSquare = null;
    let legalMoves = [];
    let lastMove = null;
    let checkSquare = null;
    let onMoveCallback = null;
    let onPromotionCallback = null;
    let currentFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    let interactive = false;
    let myColor = 'w';
    let pendingPromotion = null;

    const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

    // Parse FEN to get board position
    function parseFen(fen) {
        const board = [];
        const rows = fen.split(' ')[0].split('/');
        for (const row of rows) {
            const boardRow = [];
            for (const ch of row) {
                if (ch >= '1' && ch <= '8') {
                    for (let i = 0; i < parseInt(ch); i++) boardRow.push(null);
                } else {
                    const color = ch === ch.toUpperCase() ? 'w' : 'b';
                    const type = ch.toLowerCase();
                    boardRow.push({ color, type });
                }
            }
            board.push(boardRow);
        }
        return board;
    }

    function getTurn(fen) {
        const parts = fen.split(' ');
        return parts.length > 1 ? parts[1] : 'w';
    }

    // Convert board row/col to algebraic notation
    function toAlgebraic(col, row) {
        const fileIdx = orientation === 'white' ? col : 7 - col;
        const rankIdx = orientation === 'white' ? row : 7 - row;
        return FILES[fileIdx] + RANKS[rankIdx];
    }

    // Convert algebraic to board row/col
    function fromAlgebraic(sq) {
        const fileIdx = FILES.indexOf(sq[0]);
        const rankIdx = RANKS.indexOf(sq[1]);
        const col = orientation === 'white' ? fileIdx : 7 - fileIdx;
        const row = orientation === 'white' ? rankIdx : 7 - rankIdx;
        return { col, row };
    }

    // Create the board DOM
    function createBoard() {
        boardEl.innerHTML = '';
        squares = [];

        for (let row = 0; row < 8; row++) {
            squares[row] = [];
            for (let col = 0; col < 8; col++) {
                const sq = document.createElement('div');
                const isLight = (row + col) % 2 === 0;
                sq.className = `square ${isLight ? 'light' : 'dark'}`;
                sq.dataset.row = row;
                sq.dataset.col = col;

                // Coordinate labels
                const fileIdx = orientation === 'white' ? col : 7 - col;
                const rankIdx = orientation === 'white' ? row : 7 - row;

                if (col === 0) {
                    const rankLabel = document.createElement('span');
                    rankLabel.className = 'coord-rank';
                    rankLabel.textContent = RANKS[rankIdx];
                    sq.appendChild(rankLabel);
                }
                if (row === 7) {
                    const fileLabel = document.createElement('span');
                    fileLabel.className = 'coord-file';
                    fileLabel.textContent = FILES[fileIdx];
                    sq.appendChild(fileLabel);
                }

                sq.addEventListener('click', () => handleSquareClick(row, col));

                boardEl.appendChild(sq);
                squares[row][col] = sq;
            }
        }
    }

    // Render pieces from FEN
    function renderPieces(fen) {
        currentFen = fen || currentFen;
        const board = parseFen(currentFen);

        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const sq = squares[row][col];
                // Remove old piece
                const oldPiece = sq.querySelector('.piece');
                if (oldPiece) oldPiece.remove();

                // Board array index accounting for orientation
                const boardRow = orientation === 'white' ? row : 7 - row;
                const boardCol = orientation === 'white' ? col : 7 - col;
                const piece = board[boardRow] ? board[boardRow][boardCol] : null;

                if (piece) {
                    const el = Pieces.createElement(piece);
                    sq.appendChild(el);
                }
            }
        }

        updateHighlights();
    }

    // Update highlights (last move, check, selection)
    function updateHighlights() {
        // Clear all highlights
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                squares[r][c].classList.remove('selected', 'legal-move', 'legal-capture', 'last-move', 'check');
            }
        }

        // Last move
        if (lastMove) {
            const from = fromAlgebraic(lastMove.from);
            const to = fromAlgebraic(lastMove.to);
            squares[from.row][from.col].classList.add('last-move');
            squares[to.row][to.col].classList.add('last-move');
        }

        // Check
        if (checkSquare) {
            const pos = fromAlgebraic(checkSquare);
            squares[pos.row][pos.col].classList.add('check');
        }

        // Selection and legal moves
        if (selectedSquare) {
            squares[selectedSquare.row][selectedSquare.col].classList.add('selected');
            for (const move of legalMoves) {
                const to = fromAlgebraic(move.to);
                if (move.captured) {
                    squares[to.row][to.col].classList.add('legal-capture');
                } else {
                    squares[to.row][to.col].classList.add('legal-move');
                }
            }
        }
    }

    function handleSquareClick(row, col) {
        if (!interactive) return;

        const turn = getTurn(currentFen);
        if (turn !== myColor) return;

        const clickedAlgebraic = toAlgebraic(col, row);

        // If a square is selected, check if this click is a move
        if (selectedSquare) {
            const targetMove = legalMoves.find(m => m.to === clickedAlgebraic);
            if (targetMove) {
                // Check if promotion
                if (targetMove.promotion) {
                    pendingPromotion = { from: toAlgebraic(selectedSquare.col, selectedSquare.row), to: clickedAlgebraic };
                    showPromotionModal();
                    clearSelection();
                    return;
                }
                // Make the move
                if (onMoveCallback) {
                    onMoveCallback({
                        from: toAlgebraic(selectedSquare.col, selectedSquare.row),
                        to: clickedAlgebraic
                    });
                }
                clearSelection();
                return;
            }
        }

        // Select a piece
        const board = parseFen(currentFen);
        const boardRow = orientation === 'white' ? row : 7 - row;
        const boardCol = orientation === 'white' ? col : 7 - col;
        const piece = board[boardRow] ? board[boardRow][boardCol] : null;

        if (piece && piece.color === myColor) {
            SoundManager.click();
            selectedSquare = { row, col };
            // We need legal moves from the game controller
            legalMoves = Board._getLegalMovesForSquare(clickedAlgebraic);
            updateHighlights();
        } else {
            clearSelection();
        }
    }

    function clearSelection() {
        selectedSquare = null;
        legalMoves = [];
        updateHighlights();
    }

    function showPromotionModal() {
        const modal = document.getElementById('promotion-modal');
        const container = document.getElementById('promotion-pieces');
        container.innerHTML = '';

        const pieces = Pieces.getPromotionPieces(myColor);
        for (const p of pieces) {
            const btn = document.createElement('div');
            btn.className = 'promotion-piece';
            btn.textContent = p.unicode;
            btn.title = p.name;
            btn.addEventListener('click', () => {
                modal.style.display = 'none';
                if (onMoveCallback && pendingPromotion) {
                    onMoveCallback({
                        from: pendingPromotion.from,
                        to: pendingPromotion.to,
                        promotion: p.type
                    });
                }
                pendingPromotion = null;
            });
            container.appendChild(btn);
        }

        modal.style.display = 'block';
    }

    // Public method placeholder — will be set by Game controller
    let _getLegalMovesFn = () => [];

    return {
        init(color) {
            myColor = color === 'white' ? 'w' : 'b';
            orientation = color;
            createBoard();
        },

        render(fen) {
            renderPieces(fen);
        },

        setInteractive(val) {
            interactive = val;
        },

        setLastMove(move) {
            lastMove = move;
            updateHighlights();
        },

        setCheck(square) {
            checkSquare = square;
            updateHighlights();
        },

        clearCheck() {
            checkSquare = null;
            updateHighlights();
        },

        onMove(cb) {
            onMoveCallback = cb;
        },

        clearSelection,

        // Get board position for animation coordinates
        getSquarePosition(algebraic) {
            return fromAlgebraic(algebraic);
        },

        // Set the function to get legal moves (called by Game controller)
        setLegalMovesFn(fn) {
            _getLegalMovesFn = fn;
        },

        _getLegalMovesForSquare(sq) {
            return _getLegalMovesFn(sq);
        },

        getOrientation() {
            return orientation;
        },

        // Temporarily hide a piece on a square (for animation)
        hidePiece(algebraic) {
            const pos = fromAlgebraic(algebraic);
            const sq = squares[pos.row][pos.col];
            const piece = sq.querySelector('.piece');
            if (piece) piece.style.visibility = 'hidden';
        },

        showPiece(algebraic) {
            const pos = fromAlgebraic(algebraic);
            const sq = squares[pos.row][pos.col];
            const piece = sq.querySelector('.piece');
            if (piece) piece.style.visibility = 'visible';
        }
    };
})();
