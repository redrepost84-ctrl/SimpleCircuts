import { Tool } from './Tool';
import { Block } from '../core/Block';
import { SignalSystem } from '../core/SignalSystem';

export class DeleteTool extends Tool {
    private signalSystem: SignalSystem;
    private hoveredBlockId: string | null = null;
    private hoveredWireId: string | null = null;
    private onBlockDeleted: (blockId: string) => void;
    private onWireDeleted: (wireId: string) => void;

    constructor(
        signalSystem: SignalSystem,
        onBlockDeleted: (blockId: string) => void,
        onWireDeleted: (wireId: string) => void
    ) {
        super('delete', 'Delete', '✕', '2');
        this.signalSystem = signalSystem;
        this.onBlockDeleted = onBlockDeleted;
        this.onWireDeleted = onWireDeleted;
    }

    onMouseMove(x: number, y: number): void {
        this.hoveredBlockId = null;
        this.hoveredWireId = null;

        for (const block of this.signalSystem.getAllBlocks()) {
            if (block.containsPoint(x, y)) {
                this.hoveredBlockId = block.id;
                break;
            }
        }

        if (!this.hoveredBlockId) {
            let nearestWireId: string | null = null;
            let nearestDistance = 10;

            for (const wire of this.signalSystem.getAllWires()) {
                const fromBlock = this.signalSystem.getBlock(wire.fromBlockId);
                const toBlock = this.signalSystem.getBlock(wire.toBlockId);
                if (!fromBlock || !toBlock) continue;

                const points = wire.getPathPoints(fromBlock, toBlock);
                const distance = this.distanceToSegment(
                    x,
                    y,
                    points[0][0],
                    points[0][1],
                    points[1][0],
                    points[1][1]
                );

                if (distance < nearestDistance) {
                    nearestDistance = distance;
                    nearestWireId = wire.id;
                }
            }

            this.hoveredWireId = nearestWireId;
        }
    }

    onMouseDown(x: number, y: number): void {
        if (!this.hoveredBlockId && !this.hoveredWireId) {
            return;
        }

        if (this.hoveredBlockId) {
            const block = this.signalSystem.getBlock(this.hoveredBlockId);
            if (!block) return;

            // Delete all wires connected to this block
            const wiresToDelete: string[] = [];
            for (const wire of this.signalSystem.getAllWires()) {
                if (wire.fromBlockId === block.id || wire.toBlockId === block.id) {
                    wiresToDelete.push(wire.id);
                }
            }

            for (const wireId of wiresToDelete) {
                this.signalSystem.removeWire(wireId);
                this.onWireDeleted(wireId);
            }

            this.signalSystem.removeBlock(block.id);
            this.onBlockDeleted(block.id);
            this.hoveredBlockId = null;
            this.hoveredWireId = null;
            return;
        }

        if (this.hoveredWireId) {
            this.signalSystem.removeWire(this.hoveredWireId);
            this.onWireDeleted(this.hoveredWireId);
            this.hoveredWireId = null;
        }
    }

    onMouseUp(x: number, y: number): void {
        // No-op
    }

    onKeyDown(key: string): void {
        // No-op
    }

    getPreviewBlock(): Block | null {
        return null;
    }

    getPreviewWire(): { fromBlock: Block; toX: number; toY: number } | null {
        return null;
    }

    getHoveredBlockId(): string | null {
        return this.hoveredBlockId;
    }

    getHoveredWireId(): string | null {
        return this.hoveredWireId;
    }

    reset(): void {
        this.hoveredBlockId = null;
        this.hoveredWireId = null;
    }

    private distanceToSegment(
        px: number,
        py: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number
    ): number {
        const dx = x2 - x1;
        const dy = y2 - y1;
        if (dx === 0 && dy === 0) {
            return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
        }

        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
        const nearestX = x1 + t * dx;
        const nearestY = y1 + t * dy;
        return Math.sqrt((px - nearestX) ** 2 + (py - nearestY) ** 2);
    }
}
