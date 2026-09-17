import { Tool } from './Tool';
import { Block } from '../core/Block';
import { SignalSystem } from '../core/SignalSystem';

export class PulseTool extends Tool {
    private signalSystem: SignalSystem;
    private onPulseAdded: (blockId: string) => void;
    private _hoveredBlockId: string | null = null;

    constructor(signalSystem: SignalSystem, onPulseAdded: (blockId: string) => void) {
        super('pulse', 'Pulse', '⚡', '4');
        this.signalSystem = signalSystem;
        this.onPulseAdded = onPulseAdded;
    }

    onMouseMove(x: number, y: number): void {
        this._hoveredBlockId = null;
        for (const block of this.signalSystem.getAllBlocks()) {
            if (block.containsPoint(x, y)) {
                this._hoveredBlockId = block.id;
                break;
            }
        }
    }

    onMouseDown(x: number, y: number): void {
        for (const block of this.signalSystem.getAllBlocks()) {
            if (block.containsPoint(x, y)) {
                this.signalSystem.sendPulse(block.id);
                this.onPulseAdded(block.id);
                break;
            }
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
        return this._hoveredBlockId;
    }

    reset(): void {
        this._hoveredBlockId = null;
    }
}
