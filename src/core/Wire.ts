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

    /**
     * Get path points for rendering
     */
    getPathPoints(fromBlock: Block, toBlock: Block): [number, number][] {
        const from = fromBlock.getConnectionPoints().bottom;
        const to = toBlock.getConnectionPoints().top;
        return [
            [from[0], from[1]],
            [to[0], to[1]]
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
