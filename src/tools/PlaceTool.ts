import { Tool } from './Tool';
import { Block } from '../core/Block';
import { SignalSystem } from '../core/SignalSystem';
import { BlockType } from '../core/BlockRegistry';

export class PlaceTool extends Tool {
    private signalSystem: SignalSystem;
    private selectedBlockType: BlockType | null = null;
    private previewX: number = 0;
    private previewY: number = 0;
    private onBlockPlaced: (block: Block) => void;

    constructor(
        signalSystem: SignalSystem,
        onBlockPlaced: (block: Block) => void
    ) {
        super('place', 'Place', '⊞', 'P');
        this.signalSystem = signalSystem;
        this.onBlockPlaced = onBlockPlaced;
    }

    setSelectedBlockType(type: BlockType): void {
        this.selectedBlockType = type;
    }

    onMouseMove(x: number, y: number): void {
        this.previewX = x;
        this.previewY = y;
    }

    onMouseDown(x: number, y: number): void {
        if (!this.selectedBlockType) return;

        // Place block at cursor position (centered)
        const block = new Block(this.selectedBlockType, x, y);
        this.signalSystem.addBlock(block);
        this.onBlockPlaced(block);
    }

    onMouseUp(x: number, y: number): void {
        // No-op for place tool
    }

    onKeyDown(key: string): void {
        // No-op
    }

    getPreviewBlock(): Block | null {
        if (!this.selectedBlockType) return null;
        try {
            const preview = new Block(this.selectedBlockType, this.previewX, this.previewY);
            return preview;
        } catch (e) {
            return null;
        }
    }

    getPreviewWire(): { fromBlock: Block; toX: number; toY: number } | null {
        return null;
    }

    getHoveredBlockId(): string | null {
        return null;
    }

    reset(): void {
        this.selectedBlockType = null;
    }
}
