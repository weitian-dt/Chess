// =============================================
// GAME.JS — Main Game Controller
// =============================================

const Game = (() => {
    // Client-side chess.js for legal move calculation (display only)
    // We use a lightweight approach: parse FEN to determine legal moves
    // The server is the authority, but we need local move gen for UI

    let myColor = 'white';
    let gameCode = '';
    let gameStarted = false;
    let gameOver = false;
    let currentFen = '';
    let moveList = []; // [{number, white, black}]
    let selectedTimer = 600;

    // Minimal chess move generation for UI (legal move highlighting)
    // We'll use a stripped-down approach
    let localChess = null;

    // Load chess.js from CDN for client-side move generation
    function loadChessJS() {
        return new Promise((resolve) => {
            // Inline minimal chess logic for legal move generation
            // We'll create our own simple validator
            resolve();
        });
    }

    // Simple legal move calculator using piece rules
    // This is for UI display only — server validates all moves
    const MoveGen = (() => {
        let board = [];
        let turn = 'w';
        let castling = 'KQkq';
        let enPassant = '-';

        const FILES = 'abcdefgh';

        function parseFen(fen) {
            const parts = fen.split(' ');
            const rows = parts[0].split('/');
            board = [];
            for (let r = 0; r < 8; r++) {
                board[r] = [];
                let col = 0;
                for (const ch of rows[r]) {
                    if (ch >= '1' && ch <= '8') {
                        for (let i = 0; i < parseInt(ch); i++) board[r][col++] = null;
                    } else {
                        const color = ch === ch.toUpperCase() ? 'w' : 'b';
                        board[r][col++] = { color, type: ch.toLowerCase() };
                    }
                }
            }
            turn = parts[1] || 'w';
            castling = parts[2] || '-';
            enPassant = parts[3] || '-';
        }

        function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

        function toSq(r, c) { return FILES[c] + (8 - r); }
        function fromSq(sq) { return { r: 8 - parseInt(sq[1]), c: FILES.indexOf(sq[0]) }; }

        function getPiece(r, c) { return inBounds(r, c) ? board[r][c] : null; }

        // Check if the king of given color is in check after hypothetical move
        function isKingInCheck(color, boardState) {
            // Find king
            let kr = -1, kc = -1;
            for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) {
                    const p = boardState[r][c];
                    if (p && p.type === 'k' && p.color === color) { kr = r; kc = c; }
                }
            }
            if (kr === -1) return true;

            const opp = color === 'w' ? 'b' : 'w';

            // Check all opponent pieces
            for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) {
                    const p = boardState[r][c];
                    if (!p || p.color !== opp) continue;
                    if (canAttack(p, r, c, kr, kc, boardState)) return true;
                }
            }
            return false;
        }

        function canAttack(piece, fr, fc, tr, tc, boardState) {
            const dr = tr - fr, dc = tc - fc;
            const adr = Math.abs(dr), adc = Math.abs(dc);

            switch (piece.type) {
                case 'p': {
                    const dir = piece.color === 'w' ? -1 : 1;
                    return dr === dir && adc === 1;
                }
                case 'n': return (adr === 2 && adc === 1) || (adr === 1 && adc === 2);
                case 'b': {
                    if (adr !== adc || adr === 0) return false;
                    return isPathClear(fr, fc, tr, tc, boardState);
                }
                case 'r': {
                    if (dr !== 0 && dc !== 0) return false;
                    return isPathClear(fr, fc, tr, tc, boardState);
                }
                case 'q': {
                    if (adr !== adc && dr !== 0 && dc !== 0) return false;
                    return isPathClear(fr, fc, tr, tc, boardState);
                }
                case 'k': return adr <= 1 && adc <= 1 && (adr + adc > 0);
            }
            return false;
        }

        function isPathClear(fr, fc, tr, tc, boardState) {
            const dr = Math.sign(tr - fr), dc = Math.sign(tc - fc);
            let r = fr + dr, c = fc + dc;
            while (r !== tr || c !== tc) {
                if (boardState[r][c]) return false;
                r += dr; c += dc;
            }
            return true;
        }

        // Try a move and check if king is safe
        function isLegalMove(fr, fc, tr, tc) {
            const newBoard = board.map(row => row.map(p => p ? { ...p } : null));
            newBoard[tr][tc] = newBoard[fr][fc];
            newBoard[fr][fc] = null;

            // En passant capture
            if (newBoard[tr][tc].type === 'p' && tc !== fc && !board[tr][tc]) {
                newBoard[fr][tc] = null;
            }

            return !isKingInCheck(turn, newBoard);
        }

        function generateMoves(square) {
            parseFen(currentFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
            const { r: sr, c: sc } = fromSq(square);
            const piece = getPiece(sr, sc);
            if (!piece || piece.color !== turn) return [];

            const moves = [];

            function addMove(tr, tc, flags = {}) {
                if (!inBounds(tr, tc)) return;
                const target = getPiece(tr, tc);
                if (target && target.color === piece.color) return;
                if (!isLegalMove(sr, sc, tr, tc)) return;

                const move = {
                    from: square,
                    to: toSq(tr, tc),
                    captured: target ? true : false,
                    ...flags
                };

                // Check promotion
                if (piece.type === 'p' && (tr === 0 || tr === 7)) {
                    move.promotion = 'q';
                }

                moves.push(move);
            }

            switch (piece.type) {
                case 'p': {
                    const dir = piece.color === 'w' ? -1 : 1;
                    const startRow = piece.color === 'w' ? 6 : 1;
                    // Forward
                    if (!getPiece(sr + dir, sc)) {
                        addMove(sr + dir, sc);
                        if (sr === startRow && !getPiece(sr + 2 * dir, sc)) {
                            addMove(sr + 2 * dir, sc);
                        }
                    }
                    // Captures
                    for (const dc of [-1, 1]) {
                        const tc = sc + dc;
                        if (!inBounds(sr + dir, tc)) continue;
                        const target = getPiece(sr + dir, tc);
                        if (target && target.color !== piece.color) {
                            addMove(sr + dir, tc);
                        }
                        // En passant
                        if (enPassant !== '-' && toSq(sr + dir, tc) === enPassant) {
                            // Verify en passant is legal
                            const newBoard = board.map(row => row.map(p => p ? { ...p } : null));
                            newBoard[sr + dir][tc] = newBoard[sr][sc];
                            newBoard[sr][sc] = null;
                            newBoard[sr][tc] = null; // capture the pawn
                            if (!isKingInCheck(turn, newBoard)) {
                                moves.push({
                                    from: square,
                                    to: enPassant,
                                    captured: true,
                                    enPassant: true
                                });
                            }
                        }
                    }
                    break;
                }

                case 'n': {
                    const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
                    for (const [dr, dc] of jumps) addMove(sr + dr, sc + dc);
                    break;
                }

                case 'b': {
                    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
                        for (let i = 1; i < 8; i++) {
                            const tr = sr + dr * i, tc = sc + dc * i;
                            if (!inBounds(tr, tc)) break;
                            addMove(tr, tc);
                            if (getPiece(tr, tc)) break;
                        }
                    }
                    break;
                }

                case 'r': {
                    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
                        for (let i = 1; i < 8; i++) {
                            const tr = sr + dr * i, tc = sc + dc * i;
                            if (!inBounds(tr, tc)) break;
                            addMove(tr, tc);
                            if (getPiece(tr, tc)) break;
                        }
                    }
                    break;
                }

                case 'q': {
                    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
                        for (let i = 1; i < 8; i++) {
                            const tr = sr + dr * i, tc = sc + dc * i;
                            if (!inBounds(tr, tc)) break;
                            addMove(tr, tc);
                            if (getPiece(tr, tc)) break;
                        }
                    }
                    break;
                }

                case 'k': {
                    for (let dr = -1; dr <= 1; dr++) {
                        for (let dc = -1; dc <= 1; dc++) {
                            if (dr === 0 && dc === 0) continue;
                            addMove(sr + dr, sc + dc);
                        }
                    }
                    // Castling
                    if (piece.color === 'w' && sr === 7 && sc === 4) {
                        if (castling.includes('K') && !getPiece(7, 5) && !getPiece(7, 6)) {
                            if (!isKingInCheck('w', board) && isLegalMove(7, 4, 7, 5) && isLegalMove(7, 4, 7, 6)) {
                                moves.push({ from: square, to: 'g1', castling: 'K' });
                            }
                        }
                        if (castling.includes('Q') && !getPiece(7, 3) && !getPiece(7, 2) && !getPiece(7, 1)) {
                            if (!isKingInCheck('w', board) && isLegalMove(7, 4, 7, 3) && isLegalMove(7, 4, 7, 2)) {
                                moves.push({ from: square, to: 'c1', castling: 'Q' });
                            }
                        }
                    }
                    if (piece.color === 'b' && sr === 0 && sc === 4) {
                        if (castling.includes('k') && !getPiece(0, 5) && !getPiece(0, 6)) {
                            if (!isKingInCheck('b', board) && isLegalMove(0, 4, 0, 5) && isLegalMove(0, 4, 0, 6)) {
                                moves.push({ from: square, to: 'g8', castling: 'k' });
                            }
                        }
                        if (castling.includes('q') && !getPiece(0, 3) && !getPiece(0, 2) && !getPiece(0, 1)) {
                            if (!isKingInCheck('b', board) && isLegalMove(0, 4, 0, 3) && isLegalMove(0, 4, 0, 2)) {
                                moves.push({ from: square, to: 'c8', castling: 'q' });
                            }
                        }
                    }
                    break;
                }
            }

            return moves;
        }

        return { generateMoves, parseFen, isKingInCheck, fromSq, getPiece };
    })();

    // ===== DOM Elements =====
    const lobbyScreen = document.getElementById('lobby-screen');
    const gameScreen = document.getElementById('game-screen');
    const btnCreate = document.getElementById('btn-create');
    const btnJoin = document.getElementById('btn-join');
    const timerSelect = document.getElementById('timer-select');
    const createPanel = document.getElementById('create-panel');
    const joinPanel = document.getElementById('join-panel');
    const gameCodeEl = document.getElementById('game-code');
    const gameCodeDisplay = document.getElementById('game-code-display');
    const btnCopyCode = document.getElementById('btn-copy-code');
    const joinCodeInput = document.getElementById('join-code-input');
    const btnSubmitJoin = document.getElementById('btn-submit-join');
    const joinError = document.getElementById('join-error');
    const gameStatus = document.getElementById('game-status');
    const moveHistoryEl = document.getElementById('move-history');
    const btnTakeback = document.getElementById('btn-takeback');
    const btnDraw = document.getElementById('btn-draw');
    const btnResign = document.getElementById('btn-resign');
    const btnSound = document.getElementById('btn-sound');

    const myCapturedEl = document.getElementById('my-captured');
    const oppCapturedEl = document.getElementById('opponent-captured');

    const modalOverlay = document.getElementById('modal-overlay');
    const modalIcon = document.getElementById('modal-icon');
    const modalTitle = document.getElementById('modal-title');
    const modalText = document.getElementById('modal-text');
    const modalButtons = document.getElementById('modal-buttons');

    // Track captured pieces
    let capturedByMe = [];
    let capturedByOpp = [];

    // ===== Background Particles =====
    function initBackgroundParticles() {
        const canvas = document.getElementById('bg-particles');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const particles = [];
        for (let i = 0; i < 50; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                size: Math.random() * 2 + 0.5,
                speedX: (Math.random() - 0.5) * 0.3,
                speedY: (Math.random() - 0.5) * 0.3,
                opacity: Math.random() * 0.5 + 0.1,
                hue: 40 + Math.random() * 20
            });
        }

        function draw() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            for (const p of particles) {
                p.x += p.speedX;
                p.y += p.speedY;
                if (p.x < 0) p.x = canvas.width;
                if (p.x > canvas.width) p.x = 0;
                if (p.y < 0) p.y = canvas.height;
                if (p.y > canvas.height) p.y = 0;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fillStyle = `hsla(${p.hue}, 100%, 70%, ${p.opacity})`;
                ctx.shadowColor = `hsla(${p.hue}, 100%, 70%, 0.5)`;
                ctx.shadowBlur = 8;
                ctx.fill();
            }
            requestAnimationFrame(draw);
        }
        draw();

        window.addEventListener('resize', () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
        });
    }

    // ===== Modal Helpers =====
    function showModal(icon, title, text, buttons = []) {
        modalIcon.textContent = icon;
        modalTitle.textContent = title;
        modalText.textContent = text;
        modalButtons.innerHTML = '';

        for (const btn of buttons) {
            const el = document.createElement('button');
            el.className = `btn ${btn.class || 'btn-gold'}`;
            el.textContent = btn.text;
            el.addEventListener('click', () => {
                modalOverlay.style.display = 'none';
                if (btn.onClick) btn.onClick();
            });
            modalButtons.appendChild(el);
        }

        modalOverlay.style.display = 'flex';
    }

    function hideModal() {
        modalOverlay.style.display = 'none';
    }

    // ===== Screen Management =====
    function showLobby() {
        lobbyScreen.classList.add('active');
        gameScreen.classList.remove('active');
    }

    function showGame() {
        lobbyScreen.classList.remove('active');
        gameScreen.classList.add('active');
        Animations.resize();
    }

    // ===== Move History =====
    function addMoveToHistory(moveNotation, color) {
        if (color === 'w') {
            moveList.push({ number: moveList.length + 1, white: moveNotation, black: '' });
        } else {
            if (moveList.length > 0) {
                moveList[moveList.length - 1].black = moveNotation;
            }
        }
        renderMoveHistory();
    }

    function renderMoveHistory() {
        moveHistoryEl.innerHTML = '';
        for (const m of moveList) {
            const row = document.createElement('div');
            row.className = 'move-row';
            row.innerHTML = `
        <span class="move-number">${m.number}.</span>
        <span class="move-white">${m.white}</span>
        <span class="move-black">${m.black}</span>
      `;
            moveHistoryEl.appendChild(row);
        }
        moveHistoryEl.scrollTop = moveHistoryEl.scrollHeight;
    }

    // ===== Captured Pieces =====
    function updateCapturedDisplay() {
        myCapturedEl.innerHTML = capturedByMe.map(p =>
            `<span title="${Pieces.getName(p.type)}">${Pieces.getUnicode(p.color, p.type)}</span>`
        ).join('');
        oppCapturedEl.innerHTML = capturedByOpp.map(p =>
            `<span title="${Pieces.getName(p.type)}">${Pieces.getUnicode(p.color, p.type)}</span>`
        ).join('');
    }

    // ===== Piece Character Lookup =====
    function getPieceAt(fen, square) {
        MoveGen.parseFen(fen);
        const { r, c } = MoveGen.fromSq(square);
        const piece = MoveGen.getPiece(r, c);
        if (!piece) return '';
        return Pieces.getUnicode(piece.color, piece.type);
    }

    // ===== Move Animation =====
    async function animateMove(move, fen, prevFen) {
        const pieceChar = getPieceAt(prevFen || currentFen, move.from);
        const fromPos = Board.getSquarePosition(move.from);
        const toPos = Board.getSquarePosition(move.to);

        // Hide the piece at origin during animation
        Board.hidePiece(move.from);

        // If capture, play capture animation
        if (move.captured) {
            // Hide target piece
            Board.hidePiece(move.to);
            SoundManager.capture();
            Animations.animateCapture(toPos.col, toPos.row);
            await Animations.animateMove(fromPos.col, fromPos.row, toPos.col, toPos.row, pieceChar, 400);
        } else if (move.flags && move.flags.includes('k')) {
            // Kingside castle
            SoundManager.castle();
            await Animations.animateMove(fromPos.col, fromPos.row, toPos.col, toPos.row, pieceChar, 400);
        } else if (move.flags && move.flags.includes('q')) {
            // Queenside castle
            SoundManager.castle();
            await Animations.animateMove(fromPos.col, fromPos.row, toPos.col, toPos.row, pieceChar, 400);
        } else {
            SoundManager.move();
            await Animations.animateMove(fromPos.col, fromPos.row, toPos.col, toPos.row, pieceChar, 350);
        }

        // Promotion
        if (move.promotion) {
            Animations.animatePromotion(toPos.col, toPos.row);
        }

        // Now render the final state
        Board.render(fen);
        Board.setLastMove(move);
    }

    // ===== Game Status =====
    function updateStatus(fen) {
        const turnColor = fen.split(' ')[1];
        const isMyTurn = (turnColor === 'w' && myColor === 'white') ||
            (turnColor === 'b' && myColor === 'black');

        const turnName = turnColor === 'w' ? "White's" : "Black's";
        gameStatus.textContent = isMyTurn ? '✨ Your Turn!' : `${turnName} Turn`;
        Board.setInteractive(isMyTurn && !gameOver);
    }

    // Check detection
    function detectCheck(fen) {
        MoveGen.parseFen(fen);
        const turn = fen.split(' ')[1];
        // Find king of current turn
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const p = MoveGen.getPiece(r, c);
                if (p && p.type === 'k' && p.color === turn) {
                    const board = [];
                    for (let br = 0; br < 8; br++) {
                        board[br] = [];
                        for (let bc = 0; bc < 8; bc++) {
                            board[br][bc] = MoveGen.getPiece(br, bc);
                        }
                    }
                    if (MoveGen.isKingInCheck(turn, board)) {
                        const FILES = 'abcdefgh';
                        Board.setCheck(FILES[c] + (8 - r));
                        SoundManager.check();
                        Animations.animateCheck(
                            Board.getSquarePosition(FILES[c] + (8 - r)).col,
                            Board.getSquarePosition(FILES[c] + (8 - r)).row
                        );
                        return;
                    }
                }
            }
        }
        Board.clearCheck();
    }

    // ===== Initialize =====
    function init() {
        initBackgroundParticles();
        Network.init();

        // --- Lobby Events ---
        btnCreate.addEventListener('click', () => {
            btnCreate.style.display = 'none';
            btnJoin.style.display = 'none';
            timerSelect.style.display = 'block';
            createPanel.style.display = 'block';

            Network.createGame({ timer: selectedTimer }, (result) => {
                if (result.success) {
                    gameCode = result.code;
                    myColor = result.color;
                    gameCodeEl.textContent = result.code;
                }
            });
        });

        btnJoin.addEventListener('click', () => {
            btnCreate.style.display = 'none';
            btnJoin.style.display = 'none';
            joinPanel.style.display = 'block';
            joinCodeInput.focus();
        });

        // Timer selection
        document.querySelectorAll('.timer-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.timer-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                selectedTimer = parseInt(btn.dataset.time);
            });
        });

        btnCopyCode.addEventListener('click', () => {
            navigator.clipboard.writeText(gameCode).then(() => {
                btnCopyCode.textContent = '✅ Copied!';
                setTimeout(() => btnCopyCode.textContent = '📋 Copy Code', 2000);
            });
        });

        btnSubmitJoin.addEventListener('click', () => {
            const code = joinCodeInput.value.trim();
            if (code.length !== 6) {
                joinError.textContent = 'Please enter a 6-character code.';
                joinError.style.display = 'block';
                return;
            }

            Network.joinGame(code, (result) => {
                if (result.success) {
                    gameCode = result.code;
                    myColor = result.color;
                } else {
                    joinError.textContent = result.error;
                    joinError.style.display = 'block';
                }
            });
        });

        joinCodeInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') btnSubmitJoin.click();
        });

        // --- Game Action Buttons ---
        btnTakeback.addEventListener('click', () => {
            if (gameOver) return;
            Network.requestTakeback();
            gameStatus.textContent = '↩️ Takeback requested...';
        });

        btnDraw.addEventListener('click', () => {
            if (gameOver) return;
            Network.offerDraw();
            gameStatus.textContent = '🤝 Draw offered...';
        });

        btnResign.addEventListener('click', () => {
            if (gameOver) return;
            showModal('🏳️', 'Resign?', 'Are you sure you want to surrender?', [
                { text: 'Yes, Resign', class: 'btn-danger btn-small', onClick: () => Network.resign() },
                { text: 'Cancel', class: 'btn-purple btn-small', onClick: () => { } }
            ]);
        });

        btnSound.addEventListener('click', () => {
            const on = SoundManager.toggle();
            btnSound.textContent = on ? '🔊 Sound' : '🔇 Muted';
        });

        // --- Network Events ---
        Network.on('onOpponentJoined', () => {
            // Game will start momentarily
        });

        Network.on('onGameStart', (data) => {
            gameStarted = true;
            currentFen = data.fen;

            Board.init(myColor);
            Board.setLegalMovesFn((sq) => MoveGen.generateMoves(sq));
            Board.render(currentFen);

            Board.onMove((moveData) => {
                const prevFen = currentFen;
                Network.sendMove(moveData, async (result) => {
                    if (result.success) {
                        const move = result.move;
                        // Track captured pieces
                        if (move.captured) {
                            const capturedColor = myColor === 'white' ? 'b' : 'w';
                            capturedByMe.push({ color: capturedColor, type: move.captured === true ? 'p' : move.captured });
                            updateCapturedDisplay();
                        }

                        // Add to move history
                        addMoveToHistory(move.san, myColor === 'white' ? 'w' : 'b');

                        // Animate
                        currentFen = move.after;
                        await animateMove(move, move.after, prevFen);
                        updateStatus(move.after);
                        detectCheck(move.after);
                    }
                });
            });

            Timer.init(myColor);
            Timer.setInitial(data.timers);

            gameCodeDisplay.textContent = `Game: ${gameCode}`;
            document.getElementById('my-name').textContent =
                myColor === 'white' ? '⚪ You (White)' : '⚫ You (Black)';
            document.getElementById('opponent-name').textContent =
                myColor === 'white' ? '⚫ Opponent (Black)' : '⚪ Opponent (White)';

            updateStatus(currentFen);
            showGame();
        });

        Network.on('onOpponentMove', async (data) => {
            const prevFen = currentFen;
            const move = data.move;

            // Track captured pieces
            if (move.captured) {
                const capturedColor = myColor === 'white' ? 'w' : 'b';
                capturedByOpp.push({ color: capturedColor, type: typeof move.captured === 'string' ? move.captured : 'p' });
                updateCapturedDisplay();
            }

            // Add to move history
            const oppTurnChar = myColor === 'white' ? 'b' : 'w';
            addMoveToHistory(move.san, oppTurnChar);

            // Animate
            currentFen = data.fen;
            await animateMove(move, data.fen, prevFen);
            updateStatus(data.fen);
            detectCheck(data.fen);
        });

        Network.on('onTimerUpdate', (data) => {
            Timer.update(data.timers, data.activeTimer);
        });

        Network.on('onGameOver', (data) => {
            gameOver = true;
            Board.setInteractive(false);

            const isWinner = data.winner === myColor;
            const isDraw = !data.winner;

            let icon, title, text;
            if (isDraw) {
                icon = '🤝';
                title = 'Draw!';
                text = data.result === 'stalemate' ? 'The game ended in stalemate!' : 'The game is a draw!';
                SoundManager.defeat();
            } else if (isWinner) {
                icon = '🏆';
                title = 'Victory!';
                const reasons = {
                    checkmate: 'Checkmate! You have won the battle!',
                    timeout: 'Your opponent ran out of time!',
                    resignation: 'Your opponent has surrendered!',
                    disconnection: 'Your opponent fled the arena!'
                };
                text = reasons[data.result] || 'You win!';
                SoundManager.victory();
                Animations.animateVictory();
            } else {
                icon = '💀';
                title = 'Defeat';
                const reasons = {
                    checkmate: 'Checkmate! You have been defeated.',
                    timeout: 'You ran out of time!',
                    resignation: 'You have surrendered.',
                    disconnection: 'You were disconnected.'
                };
                text = reasons[data.result] || 'You lose.';
                SoundManager.defeat();
            }

            gameStatus.textContent = title;

            showModal(icon, title, text, [
                { text: 'New Game', class: 'btn-gold btn-small', onClick: () => window.location.reload() }
            ]);
        });

        Network.on('onTakebackRequested', (data) => {
            SoundManager.notify();
            showModal('↩️', 'Takeback Request', `Your opponent wants to take back their last move. Allow it?`, [
                { text: '✅ Allow', class: 'btn-gold btn-small', onClick: () => Network.respondTakeback(true) },
                { text: '❌ Deny', class: 'btn-purple btn-small', onClick: () => Network.respondTakeback(false) }
            ]);
        });

        Network.on('onTakebackAccepted', (data) => {
            currentFen = data.fen;
            Board.render(currentFen);
            Board.setLastMove(null);
            Board.clearCheck();
            Timer.update(data.timers, data.turn);
            updateStatus(currentFen);
            detectCheck(currentFen);

            // Remove last move from history
            if (moveList.length > 0) {
                const last = moveList[moveList.length - 1];
                if (last.black) {
                    last.black = '';
                } else {
                    moveList.pop();
                }
                renderMoveHistory();
            }

            gameStatus.textContent = '↩️ Move taken back!';
            setTimeout(() => updateStatus(currentFen), 2000);
        });

        Network.on('onTakebackDenied', () => {
            gameStatus.textContent = '❌ Takeback denied';
            setTimeout(() => updateStatus(currentFen), 2000);
        });

        Network.on('onDrawOffered', () => {
            SoundManager.notify();
            showModal('🤝', 'Draw Offer', 'Your opponent offers a draw. Accept?', [
                { text: '✅ Accept', class: 'btn-gold btn-small', onClick: () => Network.respondDraw(true) },
                { text: '❌ Decline', class: 'btn-purple btn-small', onClick: () => Network.respondDraw(false) }
            ]);
        });

        Network.on('onDrawDeclined', () => {
            gameStatus.textContent = '❌ Draw declined';
            setTimeout(() => updateStatus(currentFen), 2000);
        });

        Network.on('onOpponentDisconnected', () => {
            gameStatus.textContent = '⚠️ Opponent disconnected...';
        });
    }

    // Auto-init when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    return { init };
})();
