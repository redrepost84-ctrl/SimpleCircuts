import { Block } from './Block';

let wireIdCounter = 0;

export class Wire {
    id: string;
    fromBlockId: string;
    toBlockId: string;
    visible: boolean = true;

    constructor(fromBlockId: string, toBlockId: string) {
        if (fromBlockId === toBlockId) {
            throw new Error('Cannot create wire from a block to itself');
        }
        this.id = `wire_${wireIdCounter++}`;
        this.fromBlockId = fromBlockId;
        this.toBlockId = toBlockId;
    }

    static fromSnapshot(data: { id?: string; fromBlockId: string; toBlockId: string; visible?: boolean }): Wire {
        const wire = new Wire(data.fromBlockId, data.toBlockId);
        wire.visible = data.visible !== false;
        if (data.id) {
            wire.id = data.id;
            const numericId = Number(data.id.replace(/^wire_/, ''));
            if (Number.isFinite(numericId)) {
                wireIdCounter = Math.max(wireIdCounter, numericId + 1);
            }
        }
        return wire;
    }

    /**
     * Get path points for rendering.
     * Connects from the nearest edge-center of fromBlock to the nearest edge-center of toBlock.
     */
    getPathPoints(fromBlock: Block, toBlock: Block): [number, number][] {
        const fb = fromBlock.getBounds();
        const tb = toBlock.getBounds();

        const fcx = fb.x + fb.width / 2;
        const fcy = fb.y + fb.height / 2;
        const tcx = tb.x + tb.width / 2;
        const tcy = tb.y + tb.height / 2;

        const dx = tcx - fcx;
        const dy = tcy - fcy;

        // Pick the exit edge of fromBlock based on direction to target center
        let fromX: number, fromY: number;
        if (Math.abs(dx) >= Math.abs(dy)) {
            // Horizontal dominates
            fromX = dx > 0 ? fb.x + fb.width : fb.x;
            fromY = fcy;
        } else {
            // Vertical dominates
            fromX = fcx;
            fromY = dy > 0 ? fb.y + fb.height : fb.y;
        }

        // Pick the entry edge of toBlock (opposite side)
        let toX: number, toY: number;
        if (Math.abs(dx) >= Math.abs(dy)) {
            toX = dx > 0 ? tb.x : tb.x + tb.width;
            toY = tcy;
        } else {
            toX = tcx;
            toY = dy > 0 ? tb.y : tb.y + tb.height;
        }

        return [
            [fromX, fromY],
            [toX, toY]
        ];
    }

    /**
     * Check if point is near wire
     */
    isNear(px: number, py: number, threshold: number = 5): boolean {
        // This will be checked by the game engine with block references
        return false;
    }

    toJSON(): Record<string, any> {
        return {
            id: this.id,
            fromBlockId: this.fromBlockId,
            toBlockId: this.toBlockId,
            visible: this.visible
        };
    }
}
