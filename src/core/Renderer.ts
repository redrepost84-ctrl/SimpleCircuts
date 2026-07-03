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

        // Draw all blocks
        for (const block of signalSystem.getAllBlocks()) {
            this.drawBlock(
                block,
                block.id === hoveredBlockId,
                block.id === selectedBlockId
            );
        }

        // Draw preview wire
        if (previewWire) {
            this.drawPreviewWire(previewWire.fromBlock, previewWire.toX, previewWire.toY);
        }

        // Draw preview block
        if (previewBlock) {
            this.drawBlockPreview(previewBlock.block, previewBlock.x, previewBlock.y);
        }
    }

    /**
     * Draw a wire with directional arrows
     */
    private drawWire(wire: Wire, fromBlock: Block, toBlock: Block): void {
        const points = wire.getPathPoints(fromBlock, toBlock);
        const arrowPoints = wire.getArrowTrailPoints(points);

        // Draw wire line
        this.ctx.strokeStyle = '#333333';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(points[0][0], points[0][1]);

        for (let i = 1; i < points.length; i++) {
            this.ctx.lineTo(points[i][0], points[i][1]);
        }
        this.ctx.stroke();

        // Draw direction arrows
        this.ctx.fillStyle = '#666666';
        for (const [x, y] of arrowPoints) {
            this.ctx.beginPath();
            this.ctx.arc(x, y, 2, 0, Math.PI * 2);
            this.ctx.fill();
        }

        // Draw arrow head at destination
        if (points.length >= 2) {
            const lastPoint = points[points.length - 1];
            const prevPoint = points[points.length - 2];
            const angle = Math.atan2(lastPoint[1] - prevPoint[1], lastPoint[0] - prevPoint[0]);

            this.ctx.fillStyle = '#333333';
            this.ctx.beginPath();
            this.ctx.moveTo(lastPoint[0], lastPoint[1]);
            this.ctx.lineTo(
                lastPoint[0] - 8 * Math.cos(angle - Math.PI / 6),
                lastPoint[1] - 8 * Math.sin(angle - Math.PI / 6)
            );
            this.ctx.lineTo(
                lastPoint[0] - 8 * Math.cos(angle + Math.PI / 6),
                lastPoint[1] - 8 * Math.sin(angle + Math.PI / 6)
            );
            this.ctx.closePath();
            this.ctx.fill();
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

        const midY = (from[1] + toY) / 2;
        this.ctx.lineTo(from[0], midY);
        this.ctx.lineTo(toX, midY);
        this.ctx.lineTo(toX, toY);

        this.ctx.stroke();
        this.ctx.setLineDash([]);
    }

    /**
     * Draw a single block
     */
    private drawBlock(block: Block, isHovered: boolean, isSelected: boolean): void {
        const bounds = block.getBounds();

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
                const centerX = bounds.x + bounds.width / 2;
                const centerY = bounds.y + bounds.height / 2;
                this.ctx.fillText('?', centerX, centerY);
            }
        } else {
            // Fallback to text for non-SVG icons
            this.ctx.fillStyle = '#ffffff';
            this.ctx.font = 'bold 16px sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            const centerX = bounds.x + bounds.width / 2;
            const centerY = bounds.y + bounds.height / 2;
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
            this.ctx.fillText(String(block.signal), centerX, centerY); // Centered on block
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
        this.scale *= 1 + delta * 0.1;
        this.scale = Math.max(0.1, Math.min(this.scale, 3));

        const scaleDiff = 1 - oldScale / this.scale;
        this.offsetX += centerX * scaleDiff;
        this.offsetY += centerY * scaleDiff;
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
