// =============================================
// BOARD.JS — 3D Wizard Chess Board
//   Image-based figurine pieces, rune squares,
//   wooden frame with gold coordinates
// =============================================

const Board = (() => {
    const boardEl = document.getElementById('chess-board');
    let myColor = 'white';
    let interactive = false;
    let selectedSquare = null;
    let legalMoves = [];
    let getLegalMovesFn = null;
    let moveCallback = null;
    let lastMove = null;
    let checkSquare = null;

    const FILES = 'abcdefgh';
    const RUNES = ['ᚠ', 'ᚦ', 'ᚢ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ', 'ᛇ', 'ᛈ', 'ᛉ', 'ᛊ', 'ᛋ', 'ᛏ', 'ᛒ', 'ᛖ', 'ᛗ', 'ᛚ', 'ᛜ', 'ᛝ', 'ᛟ', 'ᛞ', 'ᚠ', 'ᚦ', 'ᚢ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ'];

    // Image paths for piece figurines
    const PIECE_IMG = {
        w: { k: 'wk', q: 'wq', r: 'wr', b: 'wb', n: 'wn', p: 'wp' },
        b: { k: 'bk', q: 'bq', r: 'br', b: 'bb', n: 'bn', p: 'bp' }
    };

    function init(color) {
        myColor = color;
        buildBoard();
        renderCoords();
    }

    // Build coordinate labels on the wooden frame
    function renderCoords() {
        const coordsTop = document.getElementById('coords-top');
        const coordsBottom = document.getElementById('coords-bottom');
        const coordsLeft = document.getElementById('coords-left');
        const coordsRight = document.getElementById('coords-right');

        if (!coordsTop) return;
        coordsTop.innerHTML = '';
        coordsBottom.innerHTML = '';
        coordsLeft.innerHTML = '';
        coordsRight.innerHTML = '';

        const files = myColor === 'white' ? 'ABCDEFGH' : 'HGFEDCBA';
        const ranks = myColor === 'white' ? '87654321' : '12345678';

        for (const f of files) {
            const topL = document.createElement('span');
            topL.className = 'coord-label';
            topL.textContent = f;
            coordsTop.appendChild(topL);

            const botL = document.createElement('span');
            botL.className = 'coord-label';
            botL.textContent = f;
            coordsBottom.appendChild(botL);
        }

        for (const r of ranks) {
            const leftL = document.createElement('span');
            leftL.className = 'coord-label';
            leftL.textContent = r;
            coordsLeft.appendChild(leftL);

            const rightL = document.createElement('span');
            rightL.className = 'coord-label';
            rightL.textContent = r;
            coordsRight.appendChild(rightL);
        }
    }

    function buildBoard() {
        boardEl.innerHTML = '';
        let runeIdx = 0;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const sq = document.createElement('div');
                const isLight = (r + c) % 2 === 0;
                sq.className = `square ${isLight ? 'light' : 'dark'}`;

                let row, col;
                if (myColor === 'white') { row = r; col = c; }
                else { row = 7 - r; col = 7 - c; }

                const sqName = FILES[col] + (8 - row);
                sq.dataset.square = sqName;

                // Add rune to dark squares
                if (!isLight) {
                    const runeSpan = document.createElement('span');
                    runeSpan.className = 'rune';
                    runeSpan.textContent = RUNES[runeIdx % RUNES.length];
                    sq.appendChild(runeSpan);
                    runeIdx++;
                }

                sq.addEventListener('click', () => handleSquareClick(sqName));
                boardEl.appendChild(sq);
            }
        }
    }

    function render(fen) {
        const rows = fen.split(' ')[0].split('/');
        // Clear all pieces
        boardEl.querySelectorAll('.piece').forEach(p => p.remove());

        for (let r = 0; r < 8; r++) {
            let col = 0;
            for (const ch of rows[r]) {
                if (ch >= '1' && ch <= '8') {
                    col += parseInt(ch);
                } else {
                    const color = ch === ch.toUpperCase() ? 'w' : 'b';
                    const type = ch.toLowerCase();
                    const sqName = FILES[col] + (8 - r);
                    const sq = boardEl.querySelector(`[data-square="${sqName}"]`);
                    if (sq) {
                        const piece = document.createElement('div');
                        piece.className = `piece ${color === 'w' ? 'white-piece' : 'black-piece'}`;
                        piece.dataset.color = color;
                        piece.dataset.type = type;
                        piece.dataset.img = PIECE_IMG[color][type];
                        sq.appendChild(piece);
                    }
                    col++;
                }
            }
        }

        // Reapply highlights
        if (lastMove) setLastMove(lastMove);
        if (checkSquare) setCheck(checkSquare);
    }

    function handleSquareClick(sqName) {
        if (!interactive) return;

        const sq = boardEl.querySelector(`[data-square="${sqName}"]`);
        const piece = sq ? sq.querySelector('.piece') : null;
        const myColorChar = myColor === 'white' ? 'w' : 'b';

        // If a piece is already selected
        if (selectedSquare) {
            // Check if clicking same square → deselect
            if (sqName === selectedSquare) {
                clearSelection();
                return;
            }

            // Check if this is a legal move target
            const move = legalMoves.find(m => m.to === sqName);
            if (move) {
                clearSelection();
                // Check for promotion
                if (move.promotion) {
                    showPromotionModal(selectedSquare, sqName, myColorChar);
                } else {
                    if (moveCallback) moveCallback({ from: move.from, to: sqName });
                }
                return;
            }

            // If clicking own piece, reselect
            if (piece && piece.dataset.color === myColorChar) {
                clearSelection();
                selectSquare(sqName);
                return;
            }

            clearSelection();
            return;
        }

        // No piece selected yet — select own piece
        if (piece && piece.dataset.color === myColorChar) {
            selectSquare(sqName);
        }
    }

    function selectSquare(sqName) {
        selectedSquare = sqName;
        const sq = boardEl.querySelector(`[data-square="${sqName}"]`);
        if (sq) sq.classList.add('selected');

        // Get legal moves
        if (getLegalMovesFn) {
            legalMoves = getLegalMovesFn(sqName);
            for (const move of legalMoves) {
                const targetSq = boardEl.querySelector(`[data-square="${move.to}"]`);
                if (targetSq) {
                    const hasPiece = targetSq.querySelector('.piece');
                    targetSq.classList.add(hasPiece || move.captured ? 'legal-capture' : 'legal-move');
                }
            }
        }
    }

    function clearSelection() {
        selectedSquare = null;
        legalMoves = [];
        boardEl.querySelectorAll('.selected, .legal-move, .legal-capture').forEach(el => {
            el.classList.remove('selected', 'legal-move', 'legal-capture');
        });
    }

    function showPromotionModal(from, to, color) {
        const modal = document.getElementById('promotion-modal');
        const container = document.getElementById('promotion-pieces');
        modal.style.display = 'block';
        container.innerHTML = '';

        const promoPieces = Pieces.getPromotionPieces(color);
        for (const p of promoPieces) {
            const btn = document.createElement('span');
            btn.className = 'promotion-piece';
            btn.textContent = p.unicode;
            btn.title = p.name;
            btn.addEventListener('click', () => {
                modal.style.display = 'none';
                if (moveCallback) moveCallback({ from, to, promotion: p.type });
            });
            container.appendChild(btn);
        }
    }

    function setLastMove(move) {
        boardEl.querySelectorAll('.last-move').forEach(el => el.classList.remove('last-move'));
        if (move) {
            lastMove = move;
            const fromSq = boardEl.querySelector(`[data-square="${move.from}"]`);
            const toSq = boardEl.querySelector(`[data-square="${move.to}"]`);
            if (fromSq) fromSq.classList.add('last-move');
            if (toSq) toSq.classList.add('last-move');
        } else {
            lastMove = null;
        }
    }

    function setCheck(sqName) {
        boardEl.querySelectorAll('.check').forEach(el => el.classList.remove('check'));
        checkSquare = sqName;
        const sq = boardEl.querySelector(`[data-square="${sqName}"]`);
        if (sq) sq.classList.add('check');
    }

    function clearCheck() {
        boardEl.querySelectorAll('.check').forEach(el => el.classList.remove('check'));
        checkSquare = null;
    }

    function hidePiece(sqName) {
        const sq = boardEl.querySelector(`[data-square="${sqName}"]`);
        if (sq) {
            const piece = sq.querySelector('.piece');
            if (piece) piece.style.visibility = 'hidden';
        }
    }

    function getSquarePosition(sqName) {
        const col = FILES.indexOf(sqName[0]);
        const row = 8 - parseInt(sqName[1]);
        if (myColor === 'white') {
            return { col, row };
        } else {
            return { col: 7 - col, row: 7 - row };
        }
    }

    return {
        init,
        render,
        setLegalMovesFn(fn) { getLegalMovesFn = fn; },
        onMove(fn) { moveCallback = fn; },
        setInteractive(v) { interactive = v; },
        setLastMove,
        setCheck,
        clearCheck,
        hidePiece,
        getSquarePosition
    };
})();
