import { Tool } from './Tool';
import { Block } from '../core/Block';
import { Wire } from '../core/Wire';
import { SignalSystem } from '../core/SignalSystem';

export class WireTool extends Tool {
    private signalSystem: SignalSystem;
    private startBlockId: string | null = null;
    private currentX: number = 0;
    private currentY: number = 0;
    private onWireCreated: (wire: Wire) => void;

    constructor(signalSystem: SignalSystem, onWireCreated: (wire: Wire) => void) {
        super('wire', 'Wire', '∿', '3');
        this.signalSystem = signalSystem;
        this.onWireCreated = onWireCreated;
    }

    onMouseMove(x: number, y: number): void {
        this.currentX = x;
        this.currentY = y;
    }

    onMouseDown(x: number, y: number): void {
        if (this.startBlockId === null) {
            // Select start block
            for (const block of this.signalSystem.getAllBlocks()) {
                if (block.containsPoint(x, y)) {
                    this.startBlockId = block.id;
                    break;
                }
            }
        } else {
            // Select end block and create wire
            let clickedBlock = false;
            for (const block of this.signalSystem.getAllBlocks()) {
                if (block.containsPoint(x, y)) {
                    clickedBlock = true;
                    if (block.id !== this.startBlockId) {
                        const wire = new Wire(this.startBlockId, block.id);
                        this.signalSystem.addWire(wire);
                        this.onWireCreated(wire);
                        this.startBlockId = null;
                    }
                    break;
                }
            }
            if (!clickedBlock) {
                // Cancel operation if clicking empty space
                this.startBlockId = null;
            }
        }
    }

    onMouseUp(x: number, y: number): void {
        // No-op
    }

    onKeyDown(key: string): void {
        if (key === 'Escape') {
            this.startBlockId = null;
        }
    }

    getPreviewBlock(): Block | null {
        return null;
    }

    getPreviewWire(): { fromBlock: Block; toX: number; toY: number } | null {
        if (this.startBlockId === null) return null;

        const startBlock = this.signalSystem.getBlock(this.startBlockId);
        if (!startBlock) return null;

        return {
            fromBlock: startBlock,
            toX: this.currentX,
            toY: this.currentY
        };
    }

    getHoveredBlockId(): string | null {
        for (const block of this.signalSystem.getAllBlocks()) {
            if (block.containsPoint(this.currentX, this.currentY)) {
                return block.id;
            }
        }
        return null;
    }

    reset(): void {
        this.startBlockId = null;
    }

    isConnecting(): boolean {
        return this.startBlockId !== null;
    }
}
