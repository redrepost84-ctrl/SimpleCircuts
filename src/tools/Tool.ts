import { Block } from '../core/Block';
import { Wire } from '../core/Wire';

export abstract class Tool {
    id: string;
    name: string;
    icon: string;
    hotkey: string;

    constructor(id: string, name: string, icon: string, hotkey: string) {
        this.id = id;
        this.name = name;
        this.icon = icon;
        this.hotkey = hotkey;
    }

    abstract onMouseMove(x: number, y: number, event?: MouseEvent): void;
    abstract onMouseDown(x: number, y: number, event?: MouseEvent): void;
    abstract onMouseUp(x: number, y: number): void;
    abstract onKeyDown(key: string): void;
    abstract getPreviewBlock(): Block | null;
    abstract getPreviewWire(): { fromBlock: Block; toX: number; toY: number } | null;
    abstract getHoveredBlockId(): string | null;
    getHoveredWireId(): string | null { return null; }
    getSelectedBlockIds(): string[] { return []; }
    getSelectionRect(): { x: number; y: number; width: number; height: number } | null { return null; }
    abstract reset(): void;
}
