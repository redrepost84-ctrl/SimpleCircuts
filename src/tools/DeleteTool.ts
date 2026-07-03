import { Tool } from './Tool';
import { Block } from '../core/Block';
import { Wire } from '../core/Wire';
import { SignalSystem } from '../core/SignalSystem';

export class DeleteTool extends Tool {
    private signalSystem: SignalSystem;
    private hoveredBlockId: string | null = null;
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

        for (const block of this.signalSystem.getAllBlocks()) {
            if (block.containsPoint(x, y)) {
                this.hoveredBlockId = block.id;
                break;
            }
        }
    }

    onMouseDown(x: number, y: number): void {
        if (!this.hoveredBlockId) {
            // Try to delete a wire
            // This would require more sophisticated wire hit detection
            return;
        }

        const block = this.signalSystem.getBlock(this.hoveredBlockId);
        if (block) {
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

    reset(): void {
        this.hoveredBlockId = null;
    }
}
