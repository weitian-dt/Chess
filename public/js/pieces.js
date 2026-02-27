// =============================================
// PIECES.JS — Chess Piece Definitions & Rendering
// =============================================

const Pieces = (() => {
    // Unicode chess pieces
    const UNICODE = {
        w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
        b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
    };

    // Wizard-themed names for fun
    const NAMES = {
        k: 'King',
        q: 'Queen',
        r: 'Castle Guardian',
        b: 'Dark Wizard',
        n: 'Enchanted Knight',
        p: 'Brave Pawn'
    };

    // Piece values for material display
    const VALUES = {
        p: 1, n: 3, b: 3, r: 5, q: 9, k: 0
    };

    return {
        getUnicode(color, type) {
            return UNICODE[color] ? UNICODE[color][type] || '' : '';
        },

        getName(type) {
            return NAMES[type] || type;
        },

        getValue(type) {
            return VALUES[type] || 0;
        },

        // Create a piece DOM element
        createElement(piece) {
            if (!piece) return null;
            const el = document.createElement('span');
            el.className = `piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`;
            el.textContent = UNICODE[piece.color][piece.type];
            el.dataset.color = piece.color;
            el.dataset.type = piece.type;
            return el;
        },

        // Get all promotion choices for a color
        getPromotionPieces(color) {
            return ['q', 'r', 'b', 'n'].map(type => ({
                type,
                unicode: UNICODE[color][type],
                name: NAMES[type]
            }));
        }
    };
})();
