export interface BlockDefinition {
    id: number;
    name: string;
    description: string;
    type: BlockType;
    color: string;
    width: number;
    height: number;
    icon: string;
    category: 'logic' | 'trigger' | 'output' | 'external' | 'utility';
    properties?: Record<string, PropertyDefinition>;
}

export interface PropertyDefinition {
    type: 'number' | 'string' | 'boolean' | 'select';
    label: string;
    default: any;
    min?: number;
    max?: number;
    options?: string[];
}

export type BlockType =
    | 'nor'
    | 'and'
    | 'or'
    | 'xor'
    | 'nand'
    | 'xnor'
    | 'toggle'
    | 'button'
    | 'generator'
    | 'timer'
    | 'led'
    | 'sound'
    | 'comment'
    | 'random'
    | 'antenna'
    | 'conductor'
    | 'battery'
    | 'counter';

export class BlockRegistry {
    private static registry: Map<BlockType, BlockDefinition> = new Map();

    static register(definition: BlockDefinition): void {
        this.registry.set(definition.type, definition);
    }

    static getDefinition(type: BlockType): BlockDefinition | undefined {
        return this.registry.get(type);
    }

    static getAllDefinitions(): BlockDefinition[] {
        return Array.from(this.registry.values()).sort((a, b) => a.id - b.id);
    }

    static initializeDefaultBlocks(): void {
        // Logic Gates
        this.register({
            id: 1,
            name: 'NOR',
            description: 'Outputs 1 only when all connected inputs are 0.',
            type: 'nor',
            color: '#ff4444',
            width: 32,
            height: 32,
            icon: 'assets/icons/nor-icon.svg',
            category: 'logic',
            properties: {
                inputs: { type: 'number', label: 'Inputs', default: 2, min: 1, max: 10 }
            }
        });

        this.register({
            id: 2,
            name: 'AND',
            description: 'Outputs 1 only when all connected inputs are 1.',
            type: 'and',
            color: '#66d9ff',
            width: 32,
            height: 32,
            icon: 'assets/icons/and-icon.svg',
            category: 'logic',
            properties: {
                inputs: { type: 'number', label: 'Inputs', default: 2, min: 1, max: 10 }
            }
        });

        this.register({
            id: 3,
            name: 'OR',
            description: 'Outputs 1 when any connected input is 1.',
            type: 'or',
            color: '#999999',
            width: 32,
            height: 32,
            icon: 'assets/icons/or-icon.svg',
            category: 'logic',
            properties: {
                inputs: { type: 'number', label: 'Inputs', default: 2, min: 1, max: 10 }
            }
        });

        this.register({
            id: 4,
            name: 'XOR',
            description: 'Outputs 1 when an odd number of inputs are 1.',
            type: 'xor',
            color: '#9966ff',
            width: 32,
            height: 32,
            icon: 'assets/icons/xor-icon.svg',
            category: 'logic',
            properties: {
                inputs: { type: 'number', label: 'Inputs', default: 2, min: 2, max: 2 }
            }
        });

        this.register({
            id: 10,
            name: 'NAND',
            description: 'Outputs 1 unless all connected inputs are 1. (Inverse of AND)',
            type: 'nand',
            color: '#1a1a4d',
            width: 32,
            height: 32,
            icon: 'assets/icons/nand-icon.svg',
            category: 'logic',
            properties: {
                inputs: { type: 'number', label: 'Inputs', default: 2, min: 1, max: 10 }
            }
        });

        this.register({
            id: 11,
            name: 'XNOR',
            description: 'Outputs 1 when all connected inputs are equal.',
            type: 'xnor',
            color: '#4d1a4d',
            width: 32,
            height: 32,
            icon: 'assets/icons/xnor-icon.svg',
            category: 'logic',
            properties: {
                inputs: { type: 'number', label: 'Inputs', default: 2, min: 1, max: 10 }
            }
        });

        // Triggers/Inputs
        this.register({
            id: 16,
            name: 'Toggle',
            description: 'Flips on or off each time it is activated.',
            type: 'toggle',
            color: '#333333',
            width: 32,
            height: 32,
            icon: 'assets/icons/toggle-icon.svg',
            category: 'trigger'
        });

        this.register({
            id: 15,
            name: 'Button',
            description: 'Emits a one-tick pulse when activated.',
            type: 'button',
            color: '#ff9900',
            width: 32,
            height: 32,
            icon: 'assets/icons/button-icon.svg',
            category: 'trigger'
        });

        this.register({
            id: 5,
            name: 'Generator',
            description: 'Always on — continuously outputs 1.',
            type: 'generator',
            color: '#ffff00',
            width: 32,
            height: 32,
            icon: 'assets/icons/generator-icon.svg',
            category: 'trigger'
        });

        this.register({
            id: 6,
            name: 'Timer',
            description: 'Waits the configured duration, then passes the signal on.',
            type: 'timer',
            color: '#ff6666',
            width: 32,
            height: 32,
            icon: 'assets/icons/timer-icon.svg',
            category: 'trigger',
            properties: {
                duration: { type: 'number', label: 'Duration (ms)', default: 1000, min: 0 }
            }
        });

        // Outputs
        this.register({
            id: 7,
            name: 'LED',
            description: 'Lights up while receiving a 1.',
            type: 'led',
            color: '#000000',
            width: 32,
            height: 32,
            icon: 'assets/icons/led-icon.svg',
            category: 'output',
            properties: {
                color: { type: 'string', label: 'Glow Color', default: '#ff2222' }
            }
        });

        this.register({
            id: 8,
            name: 'Sound',
            description: 'Plays a sound on a 1.',
            type: 'sound',
            color: '#00cccc',
            width: 32,
            height: 32,
            icon: 'assets/icons/sound-icon.svg',
            category: 'output',
            properties: {
                preset: { type: 'select', label: 'Preset Sound', default: 'beep', options: ['beep', 'click', 'buzz', 'ding', 'alarm', 'custom'] },
                customFile: { type: 'string', label: 'Custom File URL', default: '' },
                volume: { type: 'number', label: 'Volume', default: 1.0, min: 0, max: 1 },
                pitch: { type: 'number', label: 'Pitch (×)', default: 1.0, min: 0.1, max: 8.0 },
                speed: { type: 'number', label: 'Speed (×)', default: 1.0, min: 0.1, max: 8.0 }
            }
        });

        this.register({
            id: 9,
            name: 'Comment',
            description: 'A text note; does nothing.',
            type: 'comment',
            color: '#006666',
            width: 96,
            height: 32,
            icon: 'assets/icons/comment-icon.svg',
            category: 'utility',
            properties: {
                text: { type: 'string', label: 'Comment', default: '' }
            }
        });

        // External/Advanced
        this.register({
            id: 12,
            name: 'Random',
            description: 'Outputs 1 with the configured probability.',
            type: 'random',
            color: '#8B7355',
            width: 32,
            height: 32,
            icon: 'assets/icons/random-icon.svg',
            category: 'external',
            properties: {
                probability: { type: 'number', label: 'Probability', default: 0.5, min: 0.01, max: 0.99 }
            }
        });

        this.register({
            id: 13,
            name: 'Antenna',
            description: 'Wirelessly fires all antennas sharing its channel.',
            type: 'antenna',
            color: '#e8c9aa',
            width: 32,
            height: 32,
            icon: 'assets/icons/antenna-icon.svg',
            category: 'external',
            properties: {
                channel: { type: 'select', label: 'Channel', default: 'A', options: Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ') }
            }
        });

        this.register({
            id: 17,
            name: 'Conductor',
            description: 'Fires all adjacent blocks when activated.',
            type: 'conductor',
            color: '#00ffff',
            width: 32,
            height: 32,
            icon: 'assets/icons/conductor-icon.svg',
            category: 'external'
        });

        this.register({
            id: 18,
            name: 'Battery',
            description: 'Needs activation. Once on, it drains and outputs 1 until empty.',
            type: 'battery',
            color: '#0055ff', // Deep bluish saturate
            width: 32,
            height: 32,
            icon: 'assets/icons/battery-icon.svg', // Will fallback to text if missing
            category: 'output',
            properties: {
                maxBattery: { type: 'number', label: 'Maximum Battery', default: 100, min: 1, max: 9999 },
                drainInterval: { type: 'number', label: 'Drain Interval (s)', default: 1.0, min: 0.1, max: 60.0 }
            }
        });

        this.register({
            id: 19,
            name: 'Counter',
            description: 'Emits a 1-tick pulse after receiving a specific number of inputs.',
            type: 'counter',
            color: '#ff9900',
            width: 32,
            height: 32,
            icon: 'assets/icons/counter-icon.svg',
            category: 'logic',
            properties: {
                threshold: { type: 'number', label: 'Threshold', default: 5, min: 1, max: 9999 }
            }
        });
    }
}

// Initialize blocks
BlockRegistry.initializeDefaultBlocks();
