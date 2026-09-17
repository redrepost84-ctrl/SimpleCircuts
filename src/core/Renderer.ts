import { Block } from './Block';
import { Wire } from './Wire';
import { SignalSystem } from './SignalSystem';

export class Renderer {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private scale: number = 1;
    private offsetX: number = 0;
    private offsetY: number = 0;

    // Visualization flags
    showWires: boolean = true;
    showBinary: boolean = false;

    // Icon cache
    private iconCache: Map<string, HTMLImageElement> = new Map();
    // Track paths that failed so we don't retry every frame
    private iconFailed: Set<string> = new Set();

    // Per-block icon alpha (0–0.5) for fade in/out
    private iconAlpha: Map<string, number> = new Map();
    // Per-block tooltip alpha (0–1) for fade in
    private tooltipAlpha: Map<string, number> = new Map();

    private readonly ICON_FADE_SPEED = 0.05;   // per frame ~3fps at 60fps
    private readonly TOOLTIP_FADE_SPEED = 0.08;

    constructor(canvasElement: HTMLCanvasElement) {
        this.canvas = canvasElement;
        const ctx = this.canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Failed to get 2D context');
        }
        this.ctx = ctx;
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    private resizeCanvas(): void {
        const rect = this.canvas.parentElement!.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    }

    /**
     * Load and cache an SVG icon without fetch (avoids CORS on file://)
     */
    private loadIcon(iconPath: string): Promise<HTMLImageElement | null> {
        if (this.iconCache.has(iconPath)) {
            return Promise.resolve(this.iconCache.get(iconPath)!);
        }
        if (this.iconFailed.has(iconPath)) {
            return Promise.resolve(null);
        }

        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                this.iconCache.set(iconPath, img);
                resolve(img);
            };
            img.onerror = () => {
                this.iconFailed.add(iconPath);
                resolve(null);
            };
            img.src = iconPath;
        });
    }

    /**
     * Clear canvas
     */
    clear(): void {
        const isInteractive = document.body.classList.contains('interactive-mode');
        this.ctx.fillStyle = isInteractive ? '#222222' : '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    /**
     * Render entire scene
     */
    render(
        signalSystem: SignalSystem,
        hoveredBlockId: string | null,
        selectedBlockId: string | null,
        previewBlock: { block: Block; x: number; y: number } | null,
        previewWire: { fromBlock: Block; toX: number; toY: number } | null,
        inspectedBlockId: string | null = null,
        multiSelectedBlockIds: string[] = [],
        selectionRect: { x: number; y: number; width: number; height: number } | null = null,
        isPlacementBlocked: boolean = false,
        currentToolId: string = '',
        hoveredWireId: string | null = null,
        isDragging: boolean = false
    ): void {
        this.clear();

        this.ctx.save();
        this.ctx.translate(this.offsetX, this.offsetY);
        this.ctx.scale(this.scale, this.scale);

        // Draw wires
        if (this.showWires) {
            for (const wire of signalSystem.getAllWires()) {
                const fromBlock = signalSystem.getBlock(wire.fromBlockId);
                const toBlock = signalSystem.getBlock(wire.toBlockId);
                if (fromBlock && toBlock) {
                    this.drawWire(wire, fromBlock, toBlock, wire.id === hoveredWireId);
                }
            }
        }

        // Draw preview wire
        if (previewWire) {
            this.drawPreviewWire(previewWire.fromBlock, previewWire.toX, previewWire.toY);
        }

        // Draw all blocks
        for (const block of signalSystem.getAllBlocks()) {
            const isMultiSelected = multiSelectedBlockIds.includes(block.id);
            const timerCountdown = block.type === 'timer' ? signalSystem.getTimerCountdown(block.id) : null;
            const batteryLife = block.type === 'battery' ? signalSystem.getBatteryLife(block.id) : null;
            const counterValue = block.type === 'counter' ? signalSystem.getCounterValue(block.id) : null;
            this.drawBlock(
                block,
                block.id === hoveredBlockId,
                !isDragging && (block.id === selectedBlockId || isMultiSelected),
                block.id === inspectedBlockId,
                currentToolId,
                timerCountdown,
                batteryLife,
                counterValue
            );
        }

        // Draw preview block
        if (previewBlock) {
            this.drawBlockPreview(previewBlock.block, previewBlock.x, previewBlock.y, isPlacementBlocked);
        }

        if (selectionRect) {
            this.drawSelectionRect(selectionRect);
        }

        this.ctx.restore();
    }

    private drawSelectionRect(rect: { x: number; y: number; width: number; height: number }): void {
        this.ctx.fillStyle = 'rgba(0, 255, 0, 0.08)';
        this.ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
        this.ctx.strokeStyle = '#00ff00';
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([4, 4]);
        this.ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
        this.ctx.setLineDash([]);
    }

    /**
     * Draw a wire with directional arrows
     */
    private drawWire(wire: Wire, fromBlock: Block, toBlock: Block, isHovered: boolean = false): void {
        const points = wire.getPathPoints(fromBlock, toBlock);
        const [startX, startY] = points[0];
        const [endX, endY] = points[1];
        const dx = endX - startX;
        const dy = endY - startY;
        const length = Math.sqrt(dx * dx + dy * dy);

        if (length === 0) return;

        const ux = dx / length;
        const uy = dy / length;
        const px = -uy;
        const py = ux;

        // Draw wire line (thicker than the arrows)
        this.ctx.strokeStyle = '#444444';
        this.ctx.lineWidth = 7;
        this.ctx.beginPath();
        this.ctx.moveTo(startX, startY);
        this.ctx.lineTo(endX, endY);
        this.ctx.stroke();

        // Hover outline: draw a red stroke slightly wider underneath
        if (isHovered) {
            this.ctx.strokeStyle = '#ff4444';
            this.ctx.lineWidth = 13;
            this.ctx.globalAlpha = 0.5;
            this.ctx.beginPath();
            this.ctx.moveTo(startX, startY);
            this.ctx.lineTo(endX, endY);
            this.ctx.stroke();
            this.ctx.globalAlpha = 1.0;
            // Redraw the wire on top so it stays dark
            this.ctx.strokeStyle = '#444444';
            this.ctx.lineWidth = 7;
            this.ctx.beginPath();
            this.ctx.moveTo(startX, startY);
            this.ctx.lineTo(endX, endY);
            this.ctx.stroke();
        }

        // Draw animated conveyor arrows
        const spacing = 28;
        const arrowLength = 8;
        const arrowWidth = 5;
        const phase = (performance.now() * 0.05) % spacing;
        this.ctx.strokeStyle = '#7a7a7a';
        this.ctx.lineWidth = 2;
        const arrows = Math.max(1, Math.floor(length / spacing));
        for (let i = 0; i < arrows; i++) {
            const distance = phase + i * spacing;
            const t = distance % length;
            const x = startX + ux * t;
            const y = startY + uy * t;
            const tipX = x + ux * arrowLength;
            const tipY = y + uy * arrowLength;
            this.ctx.beginPath();
            this.ctx.moveTo(x - px * arrowWidth, y - py * arrowWidth);
            this.ctx.lineTo(tipX, tipY);
            this.ctx.lineTo(x + px * arrowWidth, y + py * arrowWidth);
            this.ctx.stroke();
        }
    }

    /**
     * Draw preview wire following cursor
     */
    private drawPreviewWire(fromBlock: Block, toX: number, toY: number): void {
        const from = fromBlock.getConnectionPoints().bottom;

        this.ctx.strokeStyle = '#cccccc';
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([4, 4]);
        this.ctx.beginPath();
        this.ctx.moveTo(from[0], from[1]);
        this.ctx.lineTo(toX, toY);

        this.ctx.stroke();
        this.ctx.setLineDash([]);
    }

    /**
     * Draw a single block
     */
    private drawBlock(block: Block, isHovered: boolean, isSelected: boolean, isInspected: boolean = false, toolId: string = '', timerCountdown: number | null = null, batteryLife: number | null = null, counterValue: number | null = null): void {
        const bounds = block.getBounds();
        const centerX = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;
        const id = block.id;

        // Draw block background
        this.ctx.fillStyle = block.getColor();
        this.ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);

        // Draw border
        if (isHovered) {
            // Delete tool = red, place/select have their own visuals, everything else = light blue
            if (toolId === 'delete') {
                this.ctx.strokeStyle = '#ff4444';
            } else {
                this.ctx.strokeStyle = '#66ccff';
            }
            this.ctx.lineWidth = 2;
        } else if (isSelected) {
            this.ctx.strokeStyle = '#00ff00';
            this.ctx.lineWidth = 2;
        } else {
            this.ctx.strokeStyle = '#000000';
            this.ctx.lineWidth = 1;
        }
        this.ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);

        // --- Icon fade logic ---
        // Icon is only visible when hovered or inspected, fades in to 0.5, fades out otherwise
        const wantsIcon = isHovered || isInspected;
        const TARGET_ICON_ALPHA = 0.5;
        let currentIconAlpha = this.iconAlpha.get(id) ?? 0;
        if (wantsIcon) {
            currentIconAlpha = Math.min(TARGET_ICON_ALPHA, currentIconAlpha + this.ICON_FADE_SPEED);
        } else {
            currentIconAlpha = Math.max(0, currentIconAlpha - this.ICON_FADE_SPEED);
        }
        this.iconAlpha.set(id, currentIconAlpha);

        // Draw icon if alpha > 0
        if (currentIconAlpha > 0) {
            const iconPath = block.getIcon();
            if (iconPath.endsWith('.svg')) {
                const icon = this.iconCache.get(iconPath);
                if (icon) {
                    const iconSize = Math.min(bounds.width, bounds.height) * 0.6;
                    const iconX = bounds.x + (bounds.width - iconSize) / 2;
                    const iconY = bounds.y + (bounds.height - iconSize) / 2;
                    this.ctx.globalAlpha = currentIconAlpha;
                    this.ctx.drawImage(icon, iconX, iconY, iconSize, iconSize);
                    this.ctx.globalAlpha = 1.0;
                } else if (!this.iconFailed.has(iconPath)) {
                    this.loadIcon(iconPath);
                }
            }
        }

        // Draw signal indicator (if block is glowing)
        if (block.signal === 1 && !this.showBinary) {
            this.ctx.shadowColor = block.getColor();
            this.ctx.shadowBlur = 12;
            this.ctx.strokeStyle = block.getColor();
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(bounds.x - 2, bounds.y - 2, bounds.width + 4, bounds.height + 4);
            this.ctx.shadowColor = 'transparent';
        }

        // Draw binary signal (white text on top of block)
        if (this.showBinary) {
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 12px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(String(block.signal), centerX, centerY);
        }

        // Draw comment text
        if (block.type === 'comment') {
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = '12px sans-serif';
            this.ctx.textAlign = 'left';
            this.ctx.textBaseline = 'top';
            const text = block.properties.text || '';
            const lines = text.split('\n');
            for (let i = 0; i < lines.length; i++) {
                this.ctx.fillText(lines[i], bounds.x + 4, bounds.y + 4 + i * 14);
            }
        }

        // Draw timer countdown above block
        if (block.type === 'timer' && timerCountdown !== null) {
            const secs = timerCountdown.toFixed(2); // e.g. "0.94"
            const label = secs + 's';
            this.ctx.font = 'bold 11px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'bottom';
            // Dark pill background
            const tw = this.ctx.measureText(label).width + 8;
            const th = 14;
            const tx = centerX - tw / 2;
            const ty = bounds.y - th - 2;
            this.ctx.fillStyle = 'rgba(0,0,0,0.72)';
            this.ctx.fillRect(tx, ty, tw, th);
            // Text — color shifts red→yellow→green as it counts down
            const ratio = Math.min(1, timerCountdown / ((block.properties.duration ?? 1000) / 1000));
            const r = Math.round(255 * Math.min(1, 2 * (1 - ratio)));
            const g = Math.round(255 * Math.min(1, 2 * ratio));
            this.ctx.fillStyle = `rgb(${r},${g},0)`;
            this.ctx.fillText(label, centerX, ty);
        }

        // Draw battery percentage above block
        if (block.type === 'battery' && batteryLife !== null) {
            const label = batteryLife + '%';
            this.ctx.font = 'bold 11px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'bottom';
            const tw = this.ctx.measureText(label).width + 8;
            const th = 14;
            const tx = centerX - tw / 2;
            const ty = bounds.y - th - 2;
            this.ctx.fillStyle = 'rgba(0,0,0,0.72)';
            this.ctx.fillRect(tx, ty, tw, th);
            
            // Color shifts from green -> yellow -> red as it drains
            const maxBattery = block.properties.maxBattery ?? 100;
            const ratio = Math.max(0, Math.min(1, batteryLife / maxBattery));
            const r = Math.round(255 * Math.min(1, 2 * (1 - ratio)));
            const g = Math.round(255 * Math.min(1, 2 * ratio));
            this.ctx.fillStyle = `rgb(${r},${g},0)`;
            this.ctx.fillText(label, centerX, ty);
        }

        // Draw counter value above block
        if (block.type === 'counter' && counterValue !== null) {
            const threshold = block.properties.threshold ?? 5;
            const label = `${counterValue}/${threshold}`;
            this.ctx.font = 'bold 11px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'bottom';
            const tw = this.ctx.measureText(label).width + 8;
            const th = 14;
            const tx = centerX - tw / 2;
            const ty = bounds.y - th - 2;
            this.ctx.fillStyle = 'rgba(0,0,0,0.72)';
            this.ctx.fillRect(tx, ty, tw, th);
            
            this.ctx.fillStyle = '#ff9900'; // Orange text
            this.ctx.fillText(label, centerX, ty);
        }

        // --- Tooltip fade logic ---
        let currentTooltipAlpha = this.tooltipAlpha.get(id) ?? 0;
        if (isInspected) {
            currentTooltipAlpha = Math.min(1, currentTooltipAlpha + this.TOOLTIP_FADE_SPEED);
        } else {
            currentTooltipAlpha = Math.max(0, currentTooltipAlpha - this.TOOLTIP_FADE_SPEED);
        }
        this.tooltipAlpha.set(id, currentTooltipAlpha);

        // Draw name tooltip with fade
        if (currentTooltipAlpha > 0) {
            const label = block.getName();
            this.ctx.globalAlpha = currentTooltipAlpha;
            this.ctx.fillStyle = 'rgba(0,0,0,0.65)';
            const textW = this.ctx.measureText(label).width + 16;
            this.ctx.fillRect(centerX - textW / 2, bounds.y - 28, textW, 22);
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 13px sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(label, centerX, bounds.y - 17);
            this.ctx.globalAlpha = 1.0;
        }
    }

    /**
     * Draw block preview (transparent). Hidden when placement is blocked.
     */
    private drawBlockPreview(block: Block, x: number, y: number, isBlocked: boolean = false): void {
        if (isBlocked) return;

        const bounds = { x, y, width: block.getWidth(), height: block.getHeight() };

        // Draw semi-transparent filled block
        this.ctx.globalAlpha = 0.5;
        this.ctx.fillStyle = block.getColor();
        this.ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);

        // Solid border matching block color
        this.ctx.globalAlpha = 0.7;
        this.ctx.strokeStyle = block.getColor();
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);

        this.ctx.globalAlpha = 1.0;
    }

    /**
     * Pan view
     */
    pan(dx: number, dy: number): void {
        this.offsetX += dx;
        this.offsetY += dy;
    }

    /**
     * Zoom view
     */
    zoom(delta: number, centerX: number, centerY: number): void {
        const oldScale = this.scale;
        const newScale = Math.max(0.2, Math.min(oldScale * (1 + delta * 0.1), 4));
        const worldBeforeX = (centerX - this.offsetX) / oldScale;
        const worldBeforeY = (centerY - this.offsetY) / oldScale;
        this.scale = newScale;
        this.offsetX = centerX - worldBeforeX * newScale;
        this.offsetY = centerY - worldBeforeY * newScale;
    }

    /**
     * Get canvas-to-world coordinates
     */
    canvasToWorld(canvasX: number, canvasY: number): [number, number] {
        return [
            (canvasX - this.offsetX) / this.scale,
            (canvasY - this.offsetY) / this.scale
        ];
    }

    /**
     * Get world-to-canvas coordinates
     */
    worldToCanvas(worldX: number, worldY: number): [number, number] {
        return [
            worldX * this.scale + this.offsetX,
            worldY * this.scale + this.offsetY
        ];
    }

    getScale(): number {
        return this.scale;
    }

    getOffset(): [number, number] {
        return [this.offsetX, this.offsetY];
    }
}
