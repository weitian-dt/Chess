// =============================================
// PIECES.JS — 棋子定义与渲染
// =============================================

const Pieces = (() => {
    const UNICODE = {
        w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
        b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
    };

    // Chinese wizard-themed names
    const NAMES = {
        k: '国王',
        q: '王后',
        r: '城堡守卫',
        b: '黑巫师',
        n: '魔法骑士',
        p: '勇敢小兵'
    };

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
        createElement(piece) {
            if (!piece) return null;
            const el = document.createElement('span');
            el.className = `piece ${piece.color === 'w' ? 'white-piece' : 'black-piece'}`;
            el.textContent = UNICODE[piece.color][piece.type];
            el.dataset.color = piece.color;
            el.dataset.type = piece.type;
            return el;
        },
        getPromotionPieces(color) {
            return ['q', 'r', 'b', 'n'].map(type => ({
                type,
                unicode: UNICODE[color][type],
                name: NAMES[type]
            }));
        }
    };
})();
