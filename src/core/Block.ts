import { BlockType, BlockRegistry } from './BlockRegistry';

let blockIdCounter = 0;

export class Block {
    id: string;
    type: BlockType;
    x: number;
    y: number;
    signal: number = 0; // 0 or 1
    properties: Record<string, any>;
    inputIds: string[] = [];
    outputIds: string[] = [];
    private ticksSinceActivation: number = -1;

    constructor(type: BlockType, x: number, y: number) {
        this.id = `block_${blockIdCounter++}`;
        this.type = type;
        this.properties = {};

        const definition = BlockRegistry.getDefinition(type);
        if (!definition) {
            throw new Error(`Unknown block type: ${type}`);
        }

        // Initialize default properties
        if (definition.properties) {
            for (const [key, propDef] of Object.entries(definition.properties)) {
                this.properties[key] = propDef.default;
            }
        }

        // x, y are center coordinates - convert to top-left for internal storage
        const width = definition.width;
        const height = definition.height;
        this.x = x - width / 2;
        this.y = y - height / 2;

        // Set grid snapping
        this.snapToGrid();
    }

    snapToGrid(gridSize: number = 32): void {
        const centerX = this.x + this.getWidth() / 2;
        const centerY = this.y + this.getHeight() / 2;
        const snappedCenterX = Math.round(centerX / gridSize) * gridSize;
        const snappedCenterY = Math.round(centerY / gridSize) * gridSize;
        this.x = snappedCenterX - this.getWidth() / 2;
        this.y = snappedCenterY - this.getHeight() / 2;
    }

    getWidth(): number {
        const def = BlockRegistry.getDefinition(this.type);
        return def?.width || 32;
    }

    getHeight(): number {
        const def = BlockRegistry.getDefinition(this.type);
        return def?.height || 32;
    }

    getColor(): string {
        const def = BlockRegistry.getDefinition(this.type);
        return def?.color || '#ffffff';
    }

    getIcon(): string {
        const def = BlockRegistry.getDefinition(this.type);
        return def?.icon || '?';
    }

    getName(): string {
        const def = BlockRegistry.getDefinition(this.type);
        return def?.name || this.type;
    }

    /**
     * Checks if a point is inside this block
     */
    containsPoint(px: number, py: number): boolean {
        return (
            px >= this.x &&
            px <= this.x + this.getWidth() &&
            py >= this.y &&
            py <= this.y + this.getHeight()
        );
    }

    /**
     * Get connection points for wires (4 sides)
     */
    getConnectionPoints(): { top: [number, number]; bottom: [number, number]; left: [number, number]; right: [number, number] } {
        const cx = this.x + this.getWidth() / 2;
        const cy = this.y + this.getHeight() / 2;
        const w = this.getWidth() / 2;
        const h = this.getHeight() / 2;

        return {
            top: [cx, this.y],
            bottom: [cx, this.y + this.getHeight()],
            left: [this.x, cy],
            right: [this.x + this.getWidth(), cy]
        };
    }

    /**
     * Set signal and track ticks for one-tick signals
     */
    setSignal(value: number, durationTicks: number = -1): void {
        if (value !== 0 && value !== 1) {
            throw new Error(`Signal must be 0 or 1, got ${value}`);
        }
        this.signal = value;
        this.ticksSinceActivation = durationTicks;
    }

    /**
     * Update for duration-based signals
     */
    updateTick(): void {
        if (this.ticksSinceActivation > 0) {
            this.ticksSinceActivation--;
        } else if (this.ticksSinceActivation === 0) {
            this.signal = 0;
            this.ticksSinceActivation = -1;
        }
    }

    /**
     * Check if this is a one-tick pulse
     */
    isTemporarySignal(): boolean {
        return this.ticksSinceActivation >= 0;
    }

    /**
     * Get bounding box for rendering or collision
     */
    getBounds(): { x: number; y: number; width: number; height: number } {
        return {
            x: this.x,
            y: this.y,
            width: this.getWidth(),
            height: this.getHeight()
        };
    }

    /**
     * Clone block data (for debugging)
     */
    toJSON(): Record<string, any> {
        return {
            id: this.id,
            type: this.type,
            x: this.x,
            y: this.y,
            signal: this.signal,
            properties: JSON.parse(JSON.stringify(this.properties)),
            inputIds: [...this.inputIds],
            outputIds: [...this.outputIds]
        };
    }
}
