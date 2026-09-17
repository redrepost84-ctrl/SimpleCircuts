import { Tool } from './Tool';
import { Block } from '../core/Block';
import { SignalSystem } from '../core/SignalSystem';

const GRID_SIZE = 32;

export class SelectionTool extends Tool {
    private signalSystem: SignalSystem;
    private selectedBlockIds: Set<string> = new Set();
    private hoveredBlockId: string | null = null;
    private isDraggingSelection: boolean = false;
    private isMarqueeSelecting: boolean = false;
    private dragStartX: number = 0;
    private dragStartY: number = 0;
    private marqueeStartX: number = 0;
    private marqueeStartY: number = 0;
    private marqueeCurrentX: number = 0;
    private marqueeCurrentY: number = 0;
    private originalPositions: Map<string, { x: number; y: number }> = new Map();
    private marqueeAddsToSelection: boolean = false;

    constructor(signalSystem: SignalSystem) {
        super('select', 'Select', '□', '6');
        this.signalSystem = signalSystem;
    }

    onMouseMove(x: number, y: number): void {
        this.hoveredBlockId = this.getBlockAt(x, y)?.id || null;

        if (this.isDraggingSelection) {
            const dx = Math.round((x - this.dragStartX) / GRID_SIZE) * GRID_SIZE;
            const dy = Math.round((y - this.dragStartY) / GRID_SIZE) * GRID_SIZE;

            // Compute proposed positions for all selected blocks
            const proposed = new Map<string, { x: number; y: number }>();
            for (const blockId of this.selectedBlockIds) {
                const original = this.originalPositions.get(blockId);
                if (!original) continue;
                proposed.set(blockId, { x: original.x + dx, y: original.y + dy });
            }

            // Check collision against all non-selected blocks
            const blocked = this.wouldCollide(proposed);
            if (!blocked) {
                for (const [blockId, pos] of proposed) {
                    const block = this.signalSystem.getBlock(blockId);
                    if (block) {
                        block.x = pos.x;
                        block.y = pos.y;
                    }
                }
            }
            return;
        }

        if (this.isMarqueeSelecting) {
            this.marqueeCurrentX = x;
            this.marqueeCurrentY = y;
        }
    }

    private wouldCollide(proposed: Map<string, { x: number; y: number }>): boolean {
        const allBlocks = this.signalSystem.getAllBlocks();
        for (const [blockId, pos] of proposed) {
            const movingBlock = this.signalSystem.getBlock(blockId);
            if (!movingBlock) continue;
            const pw = movingBlock.getWidth();
            const ph = movingBlock.getHeight();

            for (const other of allBlocks) {
                // Skip blocks that are also being moved
                if (proposed.has(other.id)) continue;
                const ob = other.getBounds();
                // AABB overlap
                if (
                    pos.x < ob.x + ob.width &&
                    pos.x + pw > ob.x &&
                    pos.y < ob.y + ob.height &&
                    pos.y + ph > ob.y
                ) {
                    return true;
                }
            }
        }
        return false;
    }

    onMouseDown(x: number, y: number, event?: MouseEvent): void {
        const block = this.getBlockAt(x, y);
        const additive = event?.ctrlKey || event?.metaKey || false;

        if (block) {
            if (additive) {
                if (this.selectedBlockIds.has(block.id)) {
                    this.selectedBlockIds.delete(block.id);
                    return;
                }
                this.selectedBlockIds.add(block.id);
            } else if (!this.selectedBlockIds.has(block.id)) {
                this.selectedBlockIds.clear();
                this.selectedBlockIds.add(block.id);
            }

            this.isDraggingSelection = this.selectedBlockIds.has(block.id);
            this.dragStartX = x;
            this.dragStartY = y;
            this.originalPositions.clear();
            for (const blockId of this.selectedBlockIds) {
                const selectedBlock = this.signalSystem.getBlock(blockId);
                if (selectedBlock) {
                    this.originalPositions.set(blockId, { x: selectedBlock.x, y: selectedBlock.y });
                }
            }
            return;
        }

        if (!additive) {
            this.selectedBlockIds.clear();
        }

        this.isMarqueeSelecting = true;
        this.marqueeAddsToSelection = additive;
        this.marqueeStartX = x;
        this.marqueeStartY = y;
        this.marqueeCurrentX = x;
        this.marqueeCurrentY = y;
    }

    onMouseUp(x: number, y: number): void {
        if (this.isMarqueeSelecting) {
            this.marqueeCurrentX = x;
            this.marqueeCurrentY = y;
            const rect = this.getSelectionRect();
            if (rect) {
                if (!this.marqueeAddsToSelection) {
                    this.selectedBlockIds.clear();
                }

                for (const block of this.signalSystem.getAllBlocks()) {
                    if (this.rectIntersectsBlock(rect, block)) {
                        this.selectedBlockIds.add(block.id);
                    }
                }
            }
        }

        this.isDraggingSelection = false;
        this.isMarqueeSelecting = false;
        this.originalPositions.clear();
    }

    onKeyDown(key: string): void {
        if (key === 'Escape') {
            this.selectedBlockIds.clear();
            this.isDraggingSelection = false;
            this.isMarqueeSelecting = false;
        }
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

    getSelectedBlockIds(): string[] {
        return Array.from(this.selectedBlockIds);
    }

    isDragging(): boolean {
        return this.isDraggingSelection;
    }

    getSelectionRect(): { x: number; y: number; width: number; height: number } | null {
        if (!this.isMarqueeSelecting) return null;

        const x = Math.min(this.marqueeStartX, this.marqueeCurrentX);
        const y = Math.min(this.marqueeStartY, this.marqueeCurrentY);
        const width = Math.abs(this.marqueeCurrentX - this.marqueeStartX);
        const height = Math.abs(this.marqueeCurrentY - this.marqueeStartY);

        if (width < 3 && height < 3) return null;
        return { x, y, width, height };
    }

    reset(): void {
        this.hoveredBlockId = null;
        this.isDraggingSelection = false;
        this.isMarqueeSelecting = false;
        this.originalPositions.clear();
    }

    private getBlockAt(x: number, y: number): Block | null {
        const blocks = this.signalSystem.getAllBlocks();
        for (let i = blocks.length - 1; i >= 0; i--) {
            if (blocks[i].containsPoint(x, y)) {
                return blocks[i];
            }
        }
        return null;
    }

    private rectIntersectsBlock(rect: { x: number; y: number; width: number; height: number }, block: Block): boolean {
        const bounds = block.getBounds();
        return (
            bounds.x < rect.x + rect.width &&
            bounds.x + bounds.width > rect.x &&
            bounds.y < rect.y + rect.height &&
            bounds.y + bounds.height > rect.y
        );
    }
}
