import { GameEngine } from '../core/GameEngine';
import { CircuitSaveData } from '../core/SignalSystem';
// Import package.json directly so esbuild can inline the version dynamically!
import pkg from '../../package.json';

const AUTOSAVE_KEY = 'simplecircuits.autosave';
const AUTOSAVE_INTERVAL_MS = 15000;

// Block definitions for background rendering — type name + color matching the game
const BG_BLOCK_DEFS = [
    { label: 'NOR',  color: '#ff4444' },
    { label: 'AND',  color: '#66d9ff' },
    { label: 'OR',   color: '#999999' },
    { label: 'XOR',  color: '#9966ff' },
    { label: 'NAND', color: '#1a1a4d' },
    { label: 'XNOR', color: '#4d1a4d' },
    { label: 'TGL',  color: '#333333' },
    { label: 'BTN',  color: '#ff9900' },
    { label: 'GEN',  color: '#cccc00' },
    { label: 'TMR',  color: '#ff6666' },
    { label: 'LED',  color: '#222222' },
    { label: 'SND',  color: '#00cccc' },
    { label: 'RND',  color: '#8B7355' },
    { label: 'ANT',  color: '#e8c9aa' },
    { label: 'CDR',  color: '#009999' },
];

interface FloatingBlock {
    x: number;
    y: number;
    size: number;
    color: string;
    label: string;
    vx: number;
    vy: number;
}

interface FloatingWire {
    from: FloatingBlock;
    to: FloatingBlock;
}

export class MainMenu {
    private overlay: HTMLElement;
    private bgCanvas: HTMLCanvasElement;
    private bgCtx: CanvasRenderingContext2D;
    private animFrameId: number | null = null;
    private blocks: FloatingBlock[] = [];
    private wires: FloatingWire[] = [];
    private gameEngine: GameEngine | null = null;
    private onPlay: () => void;
    private onContraptions: () => void;
    private onTutorial: () => void;

    constructor(
        overlay: HTMLElement,
        onPlay: () => void,
        onContraptions: () => void,
        onTutorial: () => void
    ) {
        this.overlay = overlay;
        this.onPlay = onPlay;
        this.onContraptions = onContraptions;
        this.onTutorial = onTutorial;

        // Background canvas
        this.bgCanvas = document.getElementById('menu-bg-canvas') as HTMLCanvasElement;
        const ctx = this.bgCanvas.getContext('2d');
        if (!ctx) throw new Error('No 2d context for menu canvas');
        this.bgCtx = ctx;

        this.resizeBg();
        window.addEventListener('resize', () => this.resizeBg());
        this.spawnBlocks();
        this.buildWires();
        this.setupButtons();
        this.updateVersionDisplay();
        this.updateContinueButton();
        this.startAnimation();
    }

    setGameEngine(engine: GameEngine): void {
        this.gameEngine = engine;
    }

    show(): void {
        this.overlay.classList.remove('menu-hidden');
        this.updateContinueButton();
        if (this.animFrameId === null) this.startAnimation();
    }

    hide(): void {
        this.overlay.classList.add('menu-hidden');
        if (this.animFrameId !== null) {
            cancelAnimationFrame(this.animFrameId);
            this.animFrameId = null;
        }
    }

    // ── Version Sync ──────────────────────────────────────────────────────────

    private updateVersionDisplay(): void {
        const versionEl = document.getElementById('menu-version');
        if (versionEl) {
            // Uses the exact version from package.json automatically!
            versionEl.textContent = `v${pkg.version} - SimpleCircuits`;
        }
    }

    // ── Autosave ──────────────────────────────────────────────────────────────

    startAutosave(): void {
        setInterval(() => {
            if (this.gameEngine && !this.isVisible()) {
                const data = this.gameEngine.exportCircuitData();
                if (data.blocks.length > 0) {
                    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({
                        data,
                        savedAt: Date.now()
                    }));
                }
            }
        }, AUTOSAVE_INTERVAL_MS);
    }

    hasAutosave(): boolean {
        return !!localStorage.getItem(AUTOSAVE_KEY);
    }

    loadAutosave(): CircuitSaveData | null {
        try {
            const raw = localStorage.getItem(AUTOSAVE_KEY);
            if (!raw) return null;
            return JSON.parse(raw).data as CircuitSaveData;
        } catch {
            return null;
        }
    }

    isVisible(): boolean {
        return !this.overlay.classList.contains('menu-hidden');
    }

    // ── Background animation ──────────────────────────────────────────────────

    private resizeBg(): void {
        this.bgCanvas.width = window.innerWidth;
        this.bgCanvas.height = window.innerHeight;
    }

    private spawnBlocks(): void {
        const count = Math.max(18, Math.floor((window.innerWidth * window.innerHeight) / 28000));
        this.blocks = [];
        for (let i = 0; i < count; i++) {
            this.blocks.push(this.makeBlock());
        }
    }

    private makeBlock(): FloatingBlock {
        const size = 32 + Math.random() * 20;
        const def = BG_BLOCK_DEFS[Math.floor(Math.random() * BG_BLOCK_DEFS.length)];
        return {
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            size,
            color: def.color,
            label: def.label,
            vx: (Math.random() - 0.5) * 0.35,
            vy: (Math.random() - 0.5) * 0.35,
        };
    }

    private buildWires(): void {
        this.wires = [];
        // Wire each block to 1–2 neighbours
        for (let i = 0; i < this.blocks.length; i++) {
            const targets = Math.floor(Math.random() * 2) + 1;
            for (let t = 0; t < targets; t++) {
                const j = (i + 1 + Math.floor(Math.random() * (this.blocks.length - 1))) % this.blocks.length;
                this.wires.push({ from: this.blocks[i], to: this.blocks[j] });
            }
        }
    }

    private startAnimation(): void {
        const tick = () => {
            this.animFrameId = requestAnimationFrame(tick);
            this.drawBg();
            this.moveBlocks();
        };
        this.animFrameId = requestAnimationFrame(tick);
    }

    private moveBlocks(): void {
        const W = this.bgCanvas.width;
        const H = this.bgCanvas.height;
        for (const b of this.blocks) {
            b.x += b.vx;
            b.y += b.vy;
            // Wrap around edges
            if (b.x > W + b.size) b.x = -b.size;
            if (b.x < -b.size) b.x = W + b.size;
            if (b.y > H + b.size) b.y = -b.size;
            if (b.y < -b.size) b.y = H + b.size;
        }
    }

    private drawBg(): void {
        const ctx = this.bgCtx;
        const W = this.bgCanvas.width;
        const H = this.bgCanvas.height;

        ctx.clearRect(0, 0, W, H);

        // Wires first (behind blocks)
        for (const wire of this.wires) {
            const a = wire.from;
            const b = wire.to;
            const ax = a.x + a.size / 2;
            const ay = a.y + a.size / 2;
            const bx = b.x + b.size / 2;
            const by = b.y + b.size / 2;
            ctx.globalAlpha = 0.18;
            ctx.strokeStyle = '#555555';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        // Blocks — drawn like real game blocks
        ctx.globalAlpha = 0.22;
        for (const b of this.blocks) {
            // Fill
            ctx.fillStyle = b.color;
            ctx.fillRect(b.x, b.y, b.size, b.size);
            // Border
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(b.x, b.y, b.size, b.size);
            // Label text
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${Math.max(8, b.size * 0.28)}px -apple-system, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(b.label, b.x + b.size / 2, b.y + b.size / 2);
        }
        ctx.globalAlpha = 1;
    }

    // ── Buttons ───────────────────────────────────────────────────────────────

    private setupButtons(): void {
        document.getElementById('menu-btn-play')?.addEventListener('click', () => {
            this.hide();
            this.onPlay();
        });

        document.getElementById('menu-btn-continue')?.addEventListener('click', () => {
            const data = this.loadAutosave();
            if (data && this.gameEngine) {
                this.gameEngine.importCircuitData(data, true);
            }
            this.hide();
            this.onPlay();
        });

        document.getElementById('menu-btn-contraptions')?.addEventListener('click', () => {
            this.hide();
            this.onContraptions();
        });

        document.getElementById('menu-btn-tutorial')?.addEventListener('click', () => {
            this.hide();
            this.onTutorial();
        });
    }

    private updateContinueButton(): void {
        const btn = document.getElementById('menu-btn-continue') as HTMLButtonElement | null;
        if (!btn) return;
        if (this.hasAutosave()) {
            btn.classList.remove('menu-btn-disabled');
            btn.disabled = false;
            try {
                const raw = localStorage.getItem(AUTOSAVE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    const d = new Date(parsed.savedAt);
                    const ago = this.timeAgo(parsed.savedAt);
                    btn.querySelector('.menu-btn-sub')!.textContent = `Last saved ${ago}`;
                }
            } catch { /* ignore */ }
        } else {
            btn.classList.add('menu-btn-disabled');
            btn.disabled = true;
            btn.querySelector('.menu-btn-sub')!.textContent = 'No autosave found';
        }
    }

    private timeAgo(ts: number): string {
        const diff = Math.floor((Date.now() - ts) / 1000);
        if (diff < 60) return `${diff}s ago`;
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        return `${Math.floor(diff / 86400)}d ago`;
    }

    // ── Pause menu ────────────────────────────────────────────────────────────

    private pauseVisible = false;

    showPause(): void {
        const p = document.getElementById('pause-menu');
        if (p) {
            p.classList.remove('pause-hidden');
            this.pauseVisible = true;
        }
    }

    hidePause(): void {
        const p = document.getElementById('pause-menu');
        if (p) {
            p.classList.add('pause-hidden');
            this.pauseVisible = false;
        }
    }

    isPauseVisible(): boolean {
        return this.pauseVisible;
    }

    togglePause(): void {
        if (this.pauseVisible) this.hidePause();
        else this.showPause();
    }
}