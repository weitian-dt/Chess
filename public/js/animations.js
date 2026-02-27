// =============================================
// ANIMATIONS.JS — Magical Chess Animations
// =============================================

const Animations = (() => {
    const canvas = document.getElementById('animation-canvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    let particles = [];
    let animatingPiece = null;
    let animationFrame = null;
    let boardSize = 0;

    function resize() {
        if (!canvas) return;
        const wrapper = canvas.parentElement;
        boardSize = wrapper.clientWidth;
        canvas.width = boardSize;
        canvas.height = boardSize;
    }

    function sqSize() {
        return boardSize / 8;
    }

    // Get pixel position for a square (col, row are 0-7)
    function getPos(col, row) {
        const s = sqSize();
        return { x: col * s + s / 2, y: row * s + s / 2 };
    }

    // Particle class
    class Particle {
        constructor(x, y, opts = {}) {
            this.x = x;
            this.y = y;
            this.vx = opts.vx || (Math.random() - 0.5) * 4;
            this.vy = opts.vy || (Math.random() - 0.5) * 4;
            this.life = opts.life || 1;
            this.decay = opts.decay || (0.015 + Math.random() * 0.02);
            this.size = opts.size || (2 + Math.random() * 3);
            this.color = opts.color || `hsl(45, 100%, ${60 + Math.random() * 30}%)`;
            this.gravity = opts.gravity || 0;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;
            this.vy += this.gravity;
            this.life -= this.decay;
            this.size *= 0.98;
        }

        draw(ctx) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, this.life);
            ctx.fillStyle = this.color;
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 6;
            ctx.beginPath();
            ctx.arc(this.x, this.y, Math.max(0.5, this.size), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        isDead() {
            return this.life <= 0;
        }
    }

    // Sparkle trail along a path
    function emitTrail(x, y, count = 3) {
        for (let i = 0; i < count; i++) {
            particles.push(new Particle(x, y, {
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                life: 0.6 + Math.random() * 0.4,
                decay: 0.02 + Math.random() * 0.02,
                size: 1.5 + Math.random() * 2.5,
                color: `hsl(${40 + Math.random() * 20}, 100%, ${60 + Math.random() * 30}%)`
            }));
        }
    }

    // Explosion burst
    function emitExplosion(x, y, count = 40, opts = {}) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
            const speed = 2 + Math.random() * (opts.speed || 5);
            particles.push(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0.8 + Math.random() * 0.5,
                decay: 0.015 + Math.random() * 0.015,
                size: 2 + Math.random() * 4,
                color: opts.color || `hsl(${Math.random() * 60}, 100%, ${50 + Math.random() * 40}%)`,
                gravity: opts.gravity || 0.05
            }));
        }
    }

    // Shatter effect — fragments flying out
    function emitShatter(x, y) {
        // Large rock-like fragments
        for (let i = 0; i < 15; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 3 + Math.random() * 6;
            particles.push(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2,
                life: 1 + Math.random() * 0.5,
                decay: 0.012,
                size: 4 + Math.random() * 6,
                color: `hsl(30, ${20 + Math.random() * 30}%, ${30 + Math.random() * 20}%)`,
                gravity: 0.15
            }));
        }
        // Sparks
        emitExplosion(x, y, 25, {
            speed: 8,
            color: `hsl(${40 + Math.random() * 20}, 100%, ${70 + Math.random() * 25}%)`,
            gravity: 0.08
        });
        // Flash
        particles.push(new Particle(x, y, {
            vx: 0, vy: 0,
            life: 0.6,
            decay: 0.05,
            size: sqSize() * 0.6,
            color: 'rgba(255, 255, 200, 0.8)',
            gravity: 0
        }));
    }

    // Purple magic swirl
    function emitMagicSwirl(x, y) {
        for (let i = 0; i < 20; i++) {
            const angle = (Math.PI * 2 * i) / 20;
            const radius = sqSize() * 0.3;
            particles.push(new Particle(
                x + Math.cos(angle) * radius,
                y + Math.sin(angle) * radius,
                {
                    vx: Math.cos(angle + Math.PI / 2) * 2,
                    vy: Math.sin(angle + Math.PI / 2) * 2,
                    life: 1,
                    decay: 0.02,
                    size: 2 + Math.random() * 2,
                    color: `hsl(${270 + Math.random() * 30}, 80%, ${50 + Math.random() * 30}%)`
                }
            ));
        }
    }

    // Main animation loop
    function loop() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Update and draw particles
        particles = particles.filter(p => {
            p.update();
            if (!p.isDead()) {
                p.draw(ctx);
                return true;
            }
            return false;
        });

        // Draw animating piece
        if (animatingPiece) {
            const p = animatingPiece;
            ctx.font = `${sqSize() * 0.75}px serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.char, p.x, p.y);
        }

        if (particles.length > 0 || animatingPiece) {
            animationFrame = requestAnimationFrame(loop);
        } else {
            animationFrame = null;
        }
    }

    function startLoop() {
        if (!animationFrame) {
            animationFrame = requestAnimationFrame(loop);
        }
    }

    // Initialize on load
    window.addEventListener('resize', resize);
    setTimeout(resize, 100);

    return {
        resize,

        // Animate a piece moving from one square to another
        // fromCol, fromRow, toCol, toRow are 0-7 board coordinates
        // pieceChar is the Unicode character
        // Returns a promise that resolves when animation is done
        animateMove(fromCol, fromRow, toCol, toRow, pieceChar, duration = 350) {
            resize();
            return new Promise(resolve => {
                const from = getPos(fromCol, fromRow);
                const to = getPos(toCol, toRow);
                const startTime = performance.now();

                animatingPiece = { char: pieceChar, x: from.x, y: from.y };
                startLoop();

                function step(now) {
                    const elapsed = now - startTime;
                    const t = Math.min(1, elapsed / duration);
                    // Ease out cubic
                    const ease = 1 - Math.pow(1 - t, 3);

                    animatingPiece.x = from.x + (to.x - from.x) * ease;
                    animatingPiece.y = from.y + (to.y - from.y) * ease;

                    // Trail sparkles
                    if (t < 0.9) {
                        emitTrail(animatingPiece.x, animatingPiece.y, 2);
                    }

                    if (t < 1) {
                        requestAnimationFrame(step);
                    } else {
                        animatingPiece = null;
                        // Landing sparkle
                        emitExplosion(to.x, to.y, 10, { speed: 2, gravity: 0 });
                        resolve();
                    }
                }

                requestAnimationFrame(step);
            });
        },

        // Capture destruction animation
        animateCapture(col, row) {
            resize();
            const pos = getPos(col, row);
            emitShatter(pos.x, pos.y);
            startLoop();

            // Screen shake effect
            const board = document.getElementById('chess-board');
            board.style.transition = 'none';
            let shakeCount = 0;
            const shakeInterval = setInterval(() => {
                const dx = (Math.random() - 0.5) * 6;
                const dy = (Math.random() - 0.5) * 6;
                board.style.transform = `translate(${dx}px, ${dy}px)`;
                shakeCount++;
                if (shakeCount > 8) {
                    clearInterval(shakeInterval);
                    board.style.transform = '';
                }
            }, 30);
        },

        // Castle animation — dual move
        animateCastle(kingFrom, kingTo, rookFrom, rookTo, kingChar, rookChar) {
            resize();
            // Animate both pieces simultaneously
            return Promise.all([
                this.animateMove(kingFrom[0], kingFrom[1], kingTo[0], kingTo[1], kingChar, 400),
                this.animateMove(rookFrom[0], rookFrom[1], rookTo[0], rookTo[1], rookChar, 400)
            ]);
        },

        // Check warning effect on king square
        animateCheck(col, row) {
            resize();
            const pos = getPos(col, row);
            emitExplosion(pos.x, pos.y, 20, {
                speed: 3,
                color: `hsl(0, 100%, ${50 + Math.random() * 30}%)`,
                gravity: 0
            });
            startLoop();
        },

        // Promotion transformation effect
        animatePromotion(col, row) {
            resize();
            const pos = getPos(col, row);
            emitMagicSwirl(pos.x, pos.y);
            emitExplosion(pos.x, pos.y, 15, { speed: 3, gravity: 0 });
            startLoop();
        },

        // Victory celebration
        animateVictory() {
            resize();
            for (let i = 0; i < 5; i++) {
                setTimeout(() => {
                    const x = Math.random() * boardSize;
                    const y = Math.random() * boardSize;
                    emitExplosion(x, y, 30, {
                        speed: 6,
                        color: `hsl(${Math.random() * 360}, 100%, ${60 + Math.random() * 30}%)`,
                        gravity: 0.03
                    });
                    startLoop();
                }, i * 300);
            }
        }
    };
})();
