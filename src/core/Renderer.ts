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
     * Load and cache an SVG icon
     */
    private async loadIcon(iconPath: string): Promise<HTMLImageElement | null> {
        if (this.iconCache.has(iconPath)) {
            return this.iconCache.get(iconPath)!;
        }

        try {
            const response = await fetch(iconPath);
            if (!response.ok) return null;
            const svgText = await response.text();
            const blob = new Blob([svgText], { type: 'image/svg+xml' });
            const url = URL.createObjectURL(blob);
            const img = new Image();
            img.src = url;
            await new Promise((resolve, reject) => {
                img.onload = resolve;
                img.onerror = reject;
            });
            this.iconCache.set(iconPath, img);
            return img;
        } catch (e) {
            console.error(`Failed to load icon: ${iconPath}`, e);
            return null;
        }
    }

    /**
     * Clear canvas
     */
    clear(): void {
        this.ctx.fillStyle = '#ffffff';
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
        previewWire: { fromBlock: Block; toX: number; toY: number } | null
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
                    this.drawWire(wire, fromBlock, toBlock);
                }
            }
        }

        // Draw preview wire
        if (previewWire) {
            this.drawPreviewWire(previewWire.fromBlock, previewWire.toX, previewWire.toY);
        }

        // Draw all blocks
        for (const block of signalSystem.getAllBlocks()) {
            this.drawBlock(
                block,
                block.id === hoveredBlockId,
                block.id === selectedBlockId
            );
        }

        // Draw preview block
        if (previewBlock) {
            this.drawBlockPreview(previewBlock.block, previewBlock.x, previewBlock.y);
        }

        this.ctx.restore();
    }

    /**
     * Draw a wire with directional arrows
     */
    private drawWire(wire: Wire, fromBlock: Block, toBlock: Block): void {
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

        // Draw wire line
        this.ctx.strokeStyle = '#444444';
        this.ctx.lineWidth = 4;
        this.ctx.beginPath();
        this.ctx.moveTo(startX, startY);
        this.ctx.lineTo(endX, endY);
        this.ctx.stroke();

        // Draw animated conveyor arrows toward the destination
        const spacing = 28;
        const arrowLength = 10;
        const arrowWidth = 6;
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
    private drawBlock(block: Block, isHovered: boolean, isSelected: boolean): void {
        const bounds = block.getBounds();
        const centerX = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;

        // Draw block background
        this.ctx.fillStyle = block.getColor();
        this.ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);

        // Draw border
        if (isHovered) {
            this.ctx.strokeStyle = '#ff0000';
            this.ctx.lineWidth = 2;
        } else if (isSelected) {
            this.ctx.strokeStyle = '#00ff00';
            this.ctx.lineWidth = 2;
        } else {
            this.ctx.strokeStyle = '#000000';
            this.ctx.lineWidth = 1;
        }
        this.ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);

        // Draw icon
        const iconPath = block.getIcon();
        if (iconPath.endsWith('.svg')) {
            // Try to load and draw SVG icon
            const icon = this.iconCache.get(iconPath);
            if (icon) {
                const iconSize = Math.min(bounds.width, bounds.height) * 0.6;
                const iconX = bounds.x + (bounds.width - iconSize) / 2;
                const iconY = bounds.y + (bounds.height - iconSize) / 2;
                this.ctx.drawImage(icon, iconX, iconY, iconSize, iconSize);
            } else {
                // Fallback: load icon asynchronously
                this.loadIcon(iconPath).then(img => {
                    if (img) {
                        // Force re-render
                    }
                });
                // Fallback to text while loading
                this.ctx.fillStyle = '#ffffff';
                this.ctx.font = 'bold 16px sans-serif';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText('?', centerX, centerY);
            }
        } else {
            // Fallback to text for non-SVG icons
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 16px sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(iconPath, centerX, centerY);
        }

        // Draw signal indicator (if block is glowing)
        if (block.signal === 1 && !this.showBinary) {
            this.ctx.shadowColor = block.getColor();
            this.ctx.shadowBlur = 12;
            this.ctx.strokeStyle = block.getColor();
            this.ctx.lineWidth = 2;
            this.ctx.strokeRect(bounds.x - 2, bounds.y - 2, bounds.width + 4, bounds.height + 4);
            this.ctx.shadowColor = 'transparent'; // Reset shadow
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
    }

    /**
     * Draw block preview (transparent)
     */
    private drawBlockPreview(block: Block, x: number, y: number): void {
        const bounds = { x, y, width: block.getWidth(), height: block.getHeight() };

        // Draw semi-transparent block
        this.ctx.fillStyle = block.getColor();
        this.ctx.globalAlpha = 0.5;
        this.ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
        this.ctx.globalAlpha = 1.0;

        // Draw dashed border
        this.ctx.strokeStyle = block.getColor();
        this.ctx.lineWidth = 2;
        this.ctx.setLineDash([4, 4]);
        this.ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
        this.ctx.setLineDash([]);

        // Draw grid snap indicator
        this.ctx.strokeStyle = '#cccccc';
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([2, 2]);
        this.ctx.strokeRect(bounds.x - 4, bounds.y - 4, bounds.width + 8, bounds.height + 8);
        this.ctx.setLineDash([]);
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
