// =============================================
// ANIMATIONS.JS — 3D Magical Chess Animations
//   with Weapon Attack Capture Effects
// =============================================

const Animations = (() => {
    const canvas = document.getElementById('animation-canvas');
    const ctx = canvas ? canvas.getContext('2d') : null;

    // Weapon overlay canvas (full screen for dramatic effects)
    const weaponCanvas = document.getElementById('weapon-canvas');
    const wCtx = weaponCanvas ? weaponCanvas.getContext('2d') : null;

    let particles = [];
    let weaponParticles = [];
    let animatingPiece = null;
    let animationFrame = null;
    let boardSize = 0;

    // Weapon types per piece
    const PIECE_WEAPONS = {
        p: { name: '剑', emoji: '⚔️', color: '#aaa', trail: '#ccc', slash: true },
        n: { name: '长矛', emoji: '🗡️', color: '#87ceeb', trail: '#5dade2', slash: true },
        b: { name: '魔杖', emoji: '✨', color: '#a855c7', trail: '#7b2d8e', magic: true },
        r: { name: '大锤', emoji: '🔨', color: '#e67e22', trail: '#f39c12', slam: true },
        q: { name: '闪电', emoji: '⚡', color: '#ffd700', trail: '#f1c40f', lightning: true },
        k: { name: '圣剑', emoji: '👑', color: '#ffd700', trail: '#ffd700', slash: true }
    };

    function resize() {
        if (!canvas) return;
        const wrapper = canvas.parentElement;
        boardSize = wrapper.clientWidth;
        canvas.width = boardSize;
        canvas.height = boardSize;

        if (weaponCanvas) {
            weaponCanvas.width = window.innerWidth;
            weaponCanvas.height = window.innerHeight;
        }
    }

    function sqSize() { return boardSize / 8; }

    function getPos(col, row) {
        const s = sqSize();
        return { x: col * s + s / 2, y: row * s + s / 2 };
    }

    // ===== Particle =====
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
            this.rotation = opts.rotation || 0;
            this.rotSpeed = opts.rotSpeed || 0;
            this.shape = opts.shape || 'circle'; // circle, spark, shard
        }
        update() {
            this.x += this.vx;
            this.y += this.vy;
            this.vy += this.gravity;
            this.life -= this.decay;
            this.size *= 0.985;
            this.rotation += this.rotSpeed;
        }
        draw(c) {
            c.save();
            c.globalAlpha = Math.max(0, this.life);
            c.translate(this.x, this.y);
            c.rotate(this.rotation);
            c.fillStyle = this.color;
            c.shadowColor = this.color;
            c.shadowBlur = 8;

            if (this.shape === 'shard') {
                c.beginPath();
                c.moveTo(0, -this.size);
                c.lineTo(this.size * 0.4, 0);
                c.lineTo(0, this.size * 0.6);
                c.lineTo(-this.size * 0.4, 0);
                c.closePath();
                c.fill();
            } else if (this.shape === 'spark') {
                c.beginPath();
                c.moveTo(0, -this.size);
                c.lineTo(this.size * 0.2, -this.size * 0.2);
                c.lineTo(this.size, 0);
                c.lineTo(this.size * 0.2, this.size * 0.2);
                c.lineTo(0, this.size);
                c.lineTo(-this.size * 0.2, this.size * 0.2);
                c.lineTo(-this.size, 0);
                c.lineTo(-this.size * 0.2, -this.size * 0.2);
                c.closePath();
                c.fill();
            } else {
                c.beginPath();
                c.arc(0, 0, Math.max(0.5, this.size), 0, Math.PI * 2);
                c.fill();
            }
            c.restore();
        }
        isDead() { return this.life <= 0; }
    }

    // ===== Emitters =====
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
                gravity: opts.gravity || 0.05,
                shape: opts.shape || 'circle'
            }));
        }
    }

    // Weapon slash effect — sword arc
    function emitSlash(x, y, weapon) {
        const color = weapon.color;
        // Arc of sparks
        for (let i = 0; i < 20; i++) {
            const angle = -Math.PI * 0.3 + (Math.PI * 0.6 * i / 20);
            const speed = 4 + Math.random() * 3;
            particles.push(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 1,
                life: 0.5 + Math.random() * 0.3,
                decay: 0.025,
                size: 2 + Math.random() * 3,
                color: color,
                shape: 'spark'
            }));
        }
        // Slash line
        for (let i = 0; i < 12; i++) {
            const t = i / 12;
            const sx = x - 20 + t * 40;
            const sy = y - 15 + Math.sin(t * Math.PI) * 10;
            particles.push(new Particle(sx, sy, {
                vx: (Math.random() - 0.5) * 0.5,
                vy: (Math.random() - 0.5) * 0.5,
                life: 0.4,
                decay: 0.03,
                size: 3 + Math.random() * 2,
                color: weapon.trail
            }));
        }
    }

    // Magic bolt effect — spiraling particles
    function emitMagicBolt(x, y, weapon) {
        for (let i = 0; i < 30; i++) {
            const angle = (Math.PI * 2 * i) / 15;
            const radius = 5 + i * 1.5;
            particles.push(new Particle(
                x + Math.cos(angle) * radius * 0.3,
                y + Math.sin(angle) * radius * 0.3,
                {
                    vx: Math.cos(angle) * 3,
                    vy: Math.sin(angle) * 3,
                    life: 0.8,
                    decay: 0.02,
                    size: 2 + Math.random() * 3,
                    color: `hsl(${270 + Math.random() * 40}, 80%, ${50 + Math.random() * 40}%)`,
                    shape: 'spark'
                }
            ));
        }
    }

    // Hammer slam — shockwave
    function emitSlam(x, y, weapon) {
        // Ring expanding outward
        for (let i = 0; i < 25; i++) {
            const angle = (Math.PI * 2 * i) / 25;
            const speed = 5 + Math.random() * 3;
            particles.push(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed * 0.5,
                life: 0.7,
                decay: 0.02,
                size: 3 + Math.random() * 4,
                color: weapon.color,
                gravity: 0.02,
                shape: 'shard',
                rotSpeed: (Math.random() - 0.5) * 0.3
            }));
        }
        // Ground dust
        for (let i = 0; i < 15; i++) {
            particles.push(new Particle(x + (Math.random() - 0.5) * 30, y + 5, {
                vx: (Math.random() - 0.5) * 4,
                vy: -Math.random() * 3,
                life: 0.6,
                decay: 0.015,
                size: 4 + Math.random() * 5,
                color: `hsl(30, 30%, ${40 + Math.random() * 20}%)`,
                gravity: 0.1
            }));
        }
    }

    // Lightning zap
    function emitLightning(x, y, weapon) {
        // Electric bolts
        for (let i = 0; i < 8; i++) {
            let bx = x, by = y;
            const angle = Math.random() * Math.PI * 2;
            for (let j = 0; j < 6; j++) {
                const nx = bx + Math.cos(angle) * (10 + Math.random() * 8) + (Math.random() - 0.5) * 15;
                const ny = by + Math.sin(angle) * (10 + Math.random() * 8) + (Math.random() - 0.5) * 15;
                particles.push(new Particle(bx, by, {
                    vx: (nx - bx) * 0.1,
                    vy: (ny - by) * 0.1,
                    life: 0.6 + Math.random() * 0.3,
                    decay: 0.04,
                    size: 2 + Math.random() * 2,
                    color: '#ffd700',
                    shape: 'spark'
                }));
                bx = nx; by = ny;
            }
        }
        // Central flash
        particles.push(new Particle(x, y, {
            vx: 0, vy: 0,
            life: 0.5,
            decay: 0.06,
            size: sqSize() * 0.5,
            color: 'rgba(255, 255, 200, 0.9)',
            gravity: 0
        }));
    }

    // Shatter debris
    function emitShatter(x, y) {
        for (let i = 0; i < 18; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 3 + Math.random() * 7;
            particles.push(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2,
                life: 1 + Math.random() * 0.5,
                decay: 0.012,
                size: 3 + Math.random() * 7,
                color: `hsl(30, ${20 + Math.random() * 30}%, ${25 + Math.random() * 25}%)`,
                gravity: 0.15,
                shape: 'shard',
                rotation: Math.random() * Math.PI,
                rotSpeed: (Math.random() - 0.5) * 0.4
            }));
        }
    }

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

    // ===== Weapon Attack Sequence =====
    // Shows the attacking piece's weapon hitting the captured piece
    function emitWeaponAttack(x, y, attackerType) {
        const weapon = PIECE_WEAPONS[attackerType] || PIECE_WEAPONS.p;

        // 1. The shattering of the captured piece
        emitShatter(x, y);

        // 2. Weapon-specific effect
        if (weapon.slash) {
            emitSlash(x, y, weapon);
        } else if (weapon.magic) {
            emitMagicBolt(x, y, weapon);
        } else if (weapon.slam) {
            emitSlam(x, y, weapon);
        } else if (weapon.lightning) {
            emitLightning(x, y, weapon);
        }

        // 3. Flash of impact
        particles.push(new Particle(x, y, {
            vx: 0, vy: 0,
            life: 0.5,
            decay: 0.04,
            size: sqSize() * 0.7,
            color: `rgba(255, 255, 255, 0.7)`,
            gravity: 0
        }));

        // 4. Weapon emoji burst
        for (let i = 0; i < 5; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 2 + Math.random() * 2;
            particles.push(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: 0.8,
                decay: 0.02,
                size: 3 + Math.random() * 2,
                color: weapon.trail,
                shape: 'spark',
                rotSpeed: (Math.random() - 0.5) * 0.2
            }));
        }
    }

    // ===== Weapon text overlay on the full-screen canvas =====
    function showWeaponText(screenX, screenY, attackerType) {
        if (!wCtx) return;
        const weapon = PIECE_WEAPONS[attackerType] || PIECE_WEAPONS.p;

        let opacity = 1;
        let scale = 0.5;
        let yOffset = 0;

        function drawFrame() {
            wCtx.clearRect(0, 0, weaponCanvas.width, weaponCanvas.height);
            if (opacity <= 0) return;

            wCtx.save();
            wCtx.globalAlpha = opacity;
            wCtx.font = `${Math.floor(40 * scale)}px serif`;
            wCtx.textAlign = 'center';
            wCtx.textBaseline = 'middle';
            wCtx.fillText(weapon.emoji, screenX, screenY + yOffset - 30);

            // Attack name
            wCtx.font = `bold ${Math.floor(18 * scale)}px 'Lora', serif`;
            wCtx.fillStyle = weapon.color;
            wCtx.shadowColor = weapon.color;
            wCtx.shadowBlur = 10;
            wCtx.fillText(weapon.name + '攻击！', screenX, screenY + yOffset + 10);
            wCtx.restore();

            opacity -= 0.02;
            scale = Math.min(1.2, scale + 0.03);
            yOffset -= 0.8;

            if (opacity > 0) {
                requestAnimationFrame(drawFrame);
            } else {
                wCtx.clearRect(0, 0, weaponCanvas.width, weaponCanvas.height);
            }
        }
        requestAnimationFrame(drawFrame);
    }

    // ===== Main Animation Loop =====
    function loop() {
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        particles = particles.filter(p => {
            p.update();
            if (!p.isDead()) {
                p.draw(ctx);
                return true;
            }
            return false;
        });

        if (animatingPiece) {
            const p = animatingPiece;
            ctx.font = `${sqSize() * 0.72}px serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            // Add drop shadow for 3D feel
            ctx.shadowColor = 'rgba(0,0,0,0.6)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 4;
            ctx.fillText(p.char, p.x, p.y);
            ctx.shadowColor = 'transparent';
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

    window.addEventListener('resize', resize);
    setTimeout(resize, 100);

    return {
        resize,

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
                    const ease = 1 - Math.pow(1 - t, 3);

                    animatingPiece.x = from.x + (to.x - from.x) * ease;
                    animatingPiece.y = from.y + (to.y - from.y) * ease;

                    if (t < 0.9) emitTrail(animatingPiece.x, animatingPiece.y, 2);

                    if (t < 1) {
                        requestAnimationFrame(step);
                    } else {
                        animatingPiece = null;
                        emitExplosion(to.x, to.y, 10, { speed: 2, gravity: 0 });
                        resolve();
                    }
                }
                requestAnimationFrame(step);
            });
        },

        // Weapon attack capture animation!
        animateCapture(col, row, attackerType) {
            resize();
            const pos = getPos(col, row);

            // Emit weapon-specific attack particles
            emitWeaponAttack(pos.x, pos.y, attackerType || 'p');
            startLoop();

            // Show weapon text overlay on screen
            // Convert board-local position to screen position
            const boardEl = document.getElementById('chess-board');
            const rect = boardEl.getBoundingClientRect();
            const screenX = rect.left + (col + 0.5) * (rect.width / 8);
            const screenY = rect.top + (row + 0.5) * (rect.height / 8);
            showWeaponText(screenX, screenY, attackerType || 'p');

            // Screen shake
            const wrapper = document.querySelector('.board-3d-container') || document.getElementById('chess-board');
            let shakeCount = 0;
            const baseTransform = wrapper.style.transform || '';
            const shakeInterval = setInterval(() => {
                const dx = (Math.random() - 0.5) * 8;
                const dy = (Math.random() - 0.5) * 8;
                wrapper.style.transform = `rotateX(35deg) translate(${dx}px, ${dy}px)`;
                shakeCount++;
                if (shakeCount > 10) {
                    clearInterval(shakeInterval);
                    wrapper.style.transform = 'rotateX(35deg)';
                }
            }, 30);
        },

        animateCastle(kingFrom, kingTo, rookFrom, rookTo, kingChar, rookChar) {
            resize();
            return Promise.all([
                this.animateMove(kingFrom[0], kingFrom[1], kingTo[0], kingTo[1], kingChar, 400),
                this.animateMove(rookFrom[0], rookFrom[1], rookTo[0], rookTo[1], rookChar, 400)
            ]);
        },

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

        animatePromotion(col, row) {
            resize();
            const pos = getPos(col, row);
            emitMagicSwirl(pos.x, pos.y);
            emitExplosion(pos.x, pos.y, 15, { speed: 3, gravity: 0 });
            startLoop();
        },

        animateVictory() {
            resize();
            for (let i = 0; i < 8; i++) {
                setTimeout(() => {
                    const x = Math.random() * boardSize;
                    const y = Math.random() * boardSize;
                    emitExplosion(x, y, 35, {
                        speed: 7,
                        color: `hsl(${Math.random() * 360}, 100%, ${60 + Math.random() * 30}%)`,
                        gravity: 0.03,
                        shape: Math.random() > 0.5 ? 'spark' : 'circle'
                    });
                    startLoop();
                }, i * 250);
            }
        },

        // Get weapon info for display
        getWeaponInfo(pieceType) {
            return PIECE_WEAPONS[pieceType] || PIECE_WEAPONS.p;
        }
    };
})();
