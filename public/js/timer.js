// =============================================
// TIMER.JS — Chess Clock Display
// =============================================

const Timer = (() => {
    const myTimerEl = document.getElementById('my-timer');
    const oppTimerEl = document.getElementById('opponent-timer');
    let myColor = 'white';
    let lastLowTimeAlert = 0;

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    }

    return {
        init(color) {
            myColor = color;
        },

        update(timers, activeTimer) {
            const myTime = timers[myColor];
            const oppColor = myColor === 'white' ? 'black' : 'white';
            const oppTime = timers[oppColor];

            myTimerEl.textContent = formatTime(myTime);
            oppTimerEl.textContent = formatTime(oppTime);

            // Low time warning
            myTimerEl.classList.toggle('low-time', myTime <= 60);
            oppTimerEl.classList.toggle('low-time', oppTime <= 60);

            // Active turn glow
            const myCard = document.querySelector('.my-card');
            const oppCard = document.querySelector('.opponent-card');
            if (myCard && oppCard) {
                myCard.classList.toggle('active-turn', activeTimer === myColor);
                oppCard.classList.toggle('active-turn', activeTimer === oppColor);
            }

            // Sound alert for low time
            if (myTime <= 30 && myTime > 0 && activeTimer === myColor) {
                const now = Date.now();
                if (now - lastLowTimeAlert > 5000) {
                    SoundManager.lowTime();
                    lastLowTimeAlert = now;
                }
            }
        },

        setInitial(timers) {
            const oppColor = myColor === 'white' ? 'black' : 'white';
            myTimerEl.textContent = formatTime(timers[myColor]);
            oppTimerEl.textContent = formatTime(timers[oppColor]);
        }
    };
})();
