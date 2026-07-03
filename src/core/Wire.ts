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

        // Simple L-shaped path
        // Determine the horizontal or vertical segment based on block positions
        // Prioritize horizontal connection if blocks are roughly aligned horizontally
        // Otherwise, prioritize vertical connection
        const path: [number, number][] = [from];
        const dx = to[0] - from[0];
        const dy = to[1] - from[1];

        if (Math.abs(dx) > Math.abs(dy)) { // More horizontal movement
            path.push([to[0], from[1]]); // Horizontal then vertical
            path.push(to);
        } else { // More vertical movement
            path.push([from[0], to[1]]); // Vertical then horizontal
            path.push(to);
        }

        return path;
    }

    /**
     * Get arrow trail points showing direction
     */
    getArrowTrailPoints(points: [number, number][]): [number, number][] {
        if (points.length < 2) return [];

        // Create arrows along the line pointing toward the destination
        const arrows: [number, number][] = [];
        const step = 20;

        for (let i = 0; i < points.length - 1; i++) {
            const p1 = points[i];
            const p2 = points[i + 1];
            const dx = p2[0] - p1[0];
            const dy = p2[1] - p1[1];
            const len = Math.sqrt(dx * dx + dy * dy);

            if (len === 0) continue;

            const numArrows = Math.floor(len / step);
            for (let j = 1; j <= numArrows; j++) {
                const t = (j * step) / len;
                arrows.push([p1[0] + dx * t, p1[1] + dy * t]);
            }
        }

        return arrows;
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
