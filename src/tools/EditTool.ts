import { Tool } from './Tool';
import { Block } from '../core/Block';
import { SignalSystem } from '../core/SignalSystem';

export class EditTool extends Tool {
    private signalSystem: SignalSystem;
    private selectedBlockId: string | null = null;
    private _hoveredBlockId: string | null = null;
    private onBlockSelected: (block: Block | null) => void;

    constructor(signalSystem: SignalSystem, onBlockSelected: (block: Block | null) => void) {
        super('edit', 'Edit', '✎', '5');
        this.signalSystem = signalSystem;
        this.onBlockSelected = onBlockSelected;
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
        let foundBlock: Block | null = null;

        for (const block of this.signalSystem.getAllBlocks()) {
            if (block.containsPoint(x, y)) {
                foundBlock = block;
                break;
            }
        }

        if (foundBlock) {
            this.selectedBlockId = foundBlock.id;
            this.onBlockSelected(foundBlock);
        } else {
            this.selectedBlockId = null;
            this.onBlockSelected(null);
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

    getSelectedBlockId(): string | null {
        return this.selectedBlockId;
    }

    updateProperty(key: string, value: any): void {
        if (!this.selectedBlockId) return;

        const block = this.signalSystem.getBlock(this.selectedBlockId);
        if (block) {
            block.properties[key] = value;
        }
    }

    reset(): void {
        this.selectedBlockId = null;
        this.onBlockSelected(null);
    }
}
