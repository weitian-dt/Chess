// =============================================
// NETWORK.JS — Socket.IO Client Communication
// =============================================

const Network = (() => {
    let socket = null;
    const handlers = {};

    function init() {
        socket = io();

        socket.on('connect', () => {
            console.log('Connected to server');
            if (handlers.onConnect) handlers.onConnect();
        });

        socket.on('disconnect', () => {
            console.log('Disconnected from server');
            if (handlers.onDisconnect) handlers.onDisconnect();
        });

        socket.on('opponent-joined', () => {
            if (handlers.onOpponentJoined) handlers.onOpponentJoined();
        });

        socket.on('game-start', (data) => {
            if (handlers.onGameStart) handlers.onGameStart(data);
        });

        socket.on('opponent-move', (data) => {
            if (handlers.onOpponentMove) handlers.onOpponentMove(data);
        });

        socket.on('timer-update', (data) => {
            if (handlers.onTimerUpdate) handlers.onTimerUpdate(data);
        });

        socket.on('game-over', (data) => {
            if (handlers.onGameOver) handlers.onGameOver(data);
        });

        socket.on('takeback-requested', (data) => {
            if (handlers.onTakebackRequested) handlers.onTakebackRequested(data);
        });

        socket.on('takeback-accepted', (data) => {
            if (handlers.onTakebackAccepted) handlers.onTakebackAccepted(data);
        });

        socket.on('takeback-denied', () => {
            if (handlers.onTakebackDenied) handlers.onTakebackDenied();
        });

        socket.on('draw-offered', (data) => {
            if (handlers.onDrawOffered) handlers.onDrawOffered(data);
        });

        socket.on('draw-declined', () => {
            if (handlers.onDrawDeclined) handlers.onDrawDeclined();
        });

        socket.on('opponent-disconnected', () => {
            if (handlers.onOpponentDisconnected) handlers.onOpponentDisconnected();
        });
    }

    return {
        init,

        on(event, handler) {
            handlers[event] = handler;
        },

        createGame(settings, callback) {
            socket.emit('create-game', settings, callback);
        },

        joinGame(code, callback) {
            socket.emit('join-game', code, callback);
        },

        sendMove(moveData, callback) {
            socket.emit('move', moveData, callback);
        },

        requestTakeback() {
            socket.emit('takeback-request');
        },

        respondTakeback(accepted) {
            socket.emit('takeback-response', accepted);
        },

        resign() {
            socket.emit('resign');
        },

        offerDraw() {
            socket.emit('draw-offer');
        },

        respondDraw(accepted) {
            socket.emit('draw-response', accepted);
        }
    };
})();
