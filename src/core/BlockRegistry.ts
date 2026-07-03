export interface BlockDefinition {
    id: number;
    name: string;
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
    | 'xnand'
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
    | 'conductor';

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
            name: 'XNAND',
            type: 'xnand',
            color: '#1a1a4d',
            width: 32,
            height: 32,
            icon: 'assets/icons/xnand-icon.svg',
            category: 'logic',
            properties: {
                inputs: { type: 'number', label: 'Inputs', default: 2, min: 1, max: 10 }
            }
        });

        this.register({
            id: 11,
            name: 'XNOR',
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
            id: 14,
            name: 'Toggle',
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
            type: 'timer',
            color: '#ff6666',
            width: 32,
            height: 32,
            icon: '⏱',
            category: 'trigger',
            properties: {
                duration: { type: 'number', label: 'Duration (ms)', default: 1000, min: 0 }
            }
        });

        // Outputs
        this.register({
            id: 7,
            name: 'LED',
            type: 'led',
            color: '#000000',
            width: 32,
            height: 32,
            icon: 'assets/icons/led-icon.svg',
            category: 'output'
        });

        this.register({
            id: 8,
            name: 'Sound',
            type: 'sound',
            color: '#00cccc',
            width: 32,
            height: 32,
            icon: 'assets/icons/sound-icon.svg',
            category: 'output',
            properties: {
                soundId: { type: 'string', label: 'Sound ID', default: 'beep' },
                volume: { type: 'number', label: 'Volume', default: 1.0, min: 0, max: 1 }
            }
        });

        this.register({
            id: 9,
            name: 'Comment',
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
            id: 14,
            name: 'Conductor',
            type: 'conductor',
            color: '#00ffff',
            width: 32,
            height: 32,
            icon: 'assets/icons/conductor-icon.svg',
            category: 'external'
        });
    }
}

// Initialize blocks
BlockRegistry.initializeDefaultBlocks();
