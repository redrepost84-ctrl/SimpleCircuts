import { SignalSystem } from './SignalSystem';
import { Renderer } from './Renderer';
import { Block } from './Block';
import { Wire } from './Wire';
import { PlaceTool } from '../tools/PlaceTool';
import { DeleteTool } from '../tools/DeleteTool';
import { WireTool } from '../tools/WireTool';
import { PulseTool } from '../tools/PulseTool';
import { EditTool } from '../tools/EditTool';
import { SelectionTool } from '../tools/SelectionTool';
import { Tool } from '../tools/Tool';
import { BlockType } from './BlockRegistry';
import { CircuitSaveData } from './SignalSystem';
import { triggerSound } from './SoundEngine';

const TICK_SPEED = 20; // ms

export class GameEngine {
    private signalSystem: SignalSystem;
    private renderer: Renderer;
    private canvas: HTMLCanvasElement;

    private tools: Map<string, Tool> = new Map();
    private currentToolId: string = 'place';

    private hoveredBlockId: string | null = null;
    private selectedBlockId: string | null = null;

    private gameLoopId: number | null = null;
    private lastTickTime: number = 0;
    private isPanning: boolean = false;
    private lastPanX: number = 0;
    private lastPanY: number = 0;

    // Callbacks
    private onBlockPlaced: (block: Block) => void = () => {};
    private onBlockDeleted: (blockId: string) => void = () => {};
    private onWireCreated: (wire: Wire) => void = () => {};
    private onWireDeleted: (wireId: string) => void = () => {};
    private onBlockSelected: (block: Block | null) => void = () => {};
    private onPulseAdded: (blockId: string) => void = () => {};
    private onToolChangedCallback: (toolId: string) => void = () => {};
    private onBlockInspectedCallback: (block: Block, cx: number, cy: number) => void = () => {};
    private onBlockUninspectedCallback: () => void = () => {};
    private onMouseMoveCallback: (x: number, y: number) => void = () => {};
    private inspectedBlockId: string | null = null;

    constructor(canvasElement: HTMLCanvasElement) {
        this.canvas = canvasElement;
        this.signalSystem = new SignalSystem();
        this.renderer = new Renderer(canvasElement);

        this.initializeTools();
        this.setupEventListeners();
        this.setupSoundHandler();
        this.start();
    }

    private setupSoundHandler(): void {
        this.signalSystem.setOnSoundTriggered((block) => {
            triggerSound(
                block.id,
                block.properties.preset || 'beep',
                block.properties.customFile || '',
                block.properties.volume ?? 1,
                block.properties.pitch ?? 1,
                block.properties.speed ?? 1
            );
        });
    }

    private initializeTools(): void {
        const placeTool = new PlaceTool(this.signalSystem, (block) => this.onBlockPlaced(block));
        const deleteTool = new DeleteTool(
            this.signalSystem,
            (blockId) => this.onBlockDeleted(blockId),
            (wireId) => this.onWireDeleted(wireId)
        );
        const wireTool = new WireTool(this.signalSystem, (wire) => this.onWireCreated(wire));
        const pulseTool = new PulseTool(this.signalSystem, (blockId) => this.onPulseAdded(blockId));
        const editTool = new EditTool(this.signalSystem, (block) => this.onBlockSelected(block));
        const selectTool = new SelectionTool(this.signalSystem);

        this.tools.set('place', placeTool);
        this.tools.set('delete', deleteTool);
        this.tools.set('wire', wireTool);
        this.tools.set('pulse', pulseTool);
        this.tools.set('edit', editTool);
        this.tools.set('select', selectTool);
    }

    private setupEventListeners(): void {
        // Mouse events
        this.canvas.addEventListener('mousemove', (e) => this.onCanvasMouseMove(e));
        this.canvas.addEventListener('mousedown', (e) => this.onCanvasMouseDown(e));
        this.canvas.addEventListener('mouseup', (e) => this.onCanvasMouseUp(e));
        this.canvas.addEventListener('wheel', (e) => this.onCanvasWheel(e), { passive: false });
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

        // Keyboard events
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
    }

    private onCanvasMouseMove(event: MouseEvent): void {
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        if (this.isPanning) {
            const dx = x - this.lastPanX;
            const dy = y - this.lastPanY;
            this.renderer.pan(dx, dy);
            this.lastPanX = x;
            this.lastPanY = y;
            return;
        }

        const [worldX, worldY] = this.renderer.canvasToWorld(x, y);
        this.onMouseMoveCallback(worldX, worldY);

        if (this.inspectedBlockId) {
            const block = this.signalSystem.getBlock(this.inspectedBlockId);
            if (block) {
                const bounds = block.getBounds();
                if (worldX < bounds.x || worldX > bounds.x + bounds.width ||
                    worldY < bounds.y || worldY > bounds.y + bounds.height) {
                    this.inspectedBlockId = null;
                    this.onBlockUninspectedCallback();
                }
            } else {
                this.inspectedBlockId = null;
                this.onBlockUninspectedCallback();
            }
        }

        const currentTool = this.tools.get(this.currentToolId);
        if (currentTool) {
            currentTool.onMouseMove(worldX, worldY);
        }
    }

    private onCanvasMouseDown(event: MouseEvent): void {
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const [worldX, worldY] = this.renderer.canvasToWorld(x, y);

        if (event.button === 2) {
            const block = this.signalSystem.getBlockAt(worldX, worldY);
            if (block) {
                this.inspectedBlockId = block.id;
                this.onBlockInspectedCallback(block, event.clientX, event.clientY);
                return;
            }
            this.isPanning = true;
            this.lastPanX = x;
            this.lastPanY = y;
            return;
        }

        if (event.button !== 0) {
            return;
        }

        const currentTool = this.tools.get(this.currentToolId);
        if (currentTool) {
            currentTool.onMouseDown(worldX, worldY, event);
        }
    }

    private onCanvasMouseUp(event: MouseEvent): void {
        if (event.button === 2) {
            this.isPanning = false;
            return;
        }

        if (this.isPanning) {
            return;
        }

        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        const [worldX, worldY] = this.renderer.canvasToWorld(x, y);
        const currentTool = this.tools.get(this.currentToolId);
        if (currentTool) {
            currentTool.onMouseUp(worldX, worldY);
        }
    }

    private onCanvasWheel(event: WheelEvent): void {
        event.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;

        const delta = event.deltaY > 0 ? -1 : 1;
        this.renderer.zoom(delta, x, y);
    }

    private onKeyDown(event: KeyboardEvent): void {
        const target = event.target as HTMLElement;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
            return; // Ignore hotkeys when typing in properties
        }

        const key = event.key.toUpperCase();

        // Tool hotkeys
        if (key === '1' || key === 'P') {
            this.setCurrentTool('place');
        } else if (key === '2') {
            this.setCurrentTool('delete');
        } else if (key === '3') {
            this.setCurrentTool('wire');
        } else if (key === '4') {
            this.setCurrentTool('pulse');
        } else if (key === '5') {
            this.setCurrentTool('edit');
        } else if (key === '6') {
            this.setCurrentTool('select');
        } else if (key === 'T') {
            this.renderer.showWires = !this.renderer.showWires;
        } else if (key === 'B') {
            this.renderer.showBinary = !this.renderer.showBinary;
        }

        const currentTool = this.tools.get(this.currentToolId);
        if (currentTool) {
            currentTool.onKeyDown(key);
        }
    }

    private onKeyUp(event: KeyboardEvent): void {
        // No-op for now
    }

    private gameLoop = (): void => {
        const now = Date.now();

        // Update game state
        if (now - this.lastTickTime >= TICK_SPEED) {
            this.signalSystem.tick();
            this.lastTickTime = now;
        }

        // Render
        const currentTool = this.tools.get(this.currentToolId);
        const previewBlock = currentTool?.getPreviewBlock() || null;
        const previewWire = currentTool?.getPreviewWire() || null;
        const toolHoveredBlockId = currentTool?.getHoveredBlockId() || null;
        const multiSelectedBlockIds = currentTool?.getSelectedBlockIds() || [];
        const selectionRect = currentTool?.getSelectionRect() || null;
        const isPlacementBlocked = (currentTool as any)?.isPlacementBlocked?.() ?? false;
        const hoveredWireId = (currentTool as any)?.getHoveredWireId?.() ?? null;
        const isDragging = (currentTool as any)?.isDragging?.() ?? false;

        this.renderer.render(
            this.signalSystem,
            toolHoveredBlockId,
            this.selectedBlockId,
            previewBlock ? { block: previewBlock, x: previewBlock.x, y: previewBlock.y } : null,
            previewWire,
            this.inspectedBlockId,
            multiSelectedBlockIds,
            selectionRect,
            isPlacementBlocked,
            this.currentToolId,
            hoveredWireId,
            isDragging
        );

        this.gameLoopId = requestAnimationFrame(this.gameLoop);
    };

    start(): void {
        if (this.gameLoopId === null) {
            this.gameLoopId = requestAnimationFrame(this.gameLoop);
        }
    }

    stop(): void {
        if (this.gameLoopId !== null) {
            cancelAnimationFrame(this.gameLoopId);
            this.gameLoopId = null;
        }
    }

    setCurrentTool(toolId: string): void {
        // Only reset if changing to a different tool
        if (toolId !== this.currentToolId) {
            const oldTool = this.tools.get(this.currentToolId);
            if (oldTool) {
                oldTool.reset();
            }
        }

        this.currentToolId = toolId;
        this.onToolChangedCallback(toolId);
    }

    getCurrentTool(): Tool | undefined {
        return this.tools.get(this.currentToolId);
    }

    setSelectedBlockType(type: BlockType): void {
        const placeTool = this.tools.get('place') as PlaceTool;
        if (placeTool) {
            placeTool.setSelectedBlockType(type);
            this.setCurrentTool('place');
        }
    }

    getSignalSystem(): SignalSystem {
        return this.signalSystem;
    }

    getSelectedBlock(): Block | null {
        if (!this.selectedBlockId) return null;
        return this.signalSystem.getBlock(this.selectedBlockId) || null;
    }

    getCurrentToolId(): string {
        return this.currentToolId;
    }

    // Event listeners
    onBlockPlacedChanged(callback: (block: Block) => void): void {
        this.onBlockPlaced = callback;
    }

    onBlockDeletedChanged(callback: (blockId: string) => void): void {
        this.onBlockDeleted = callback;
    }

    onWireCreatedChanged(callback: (wire: Wire) => void): void {
        this.onWireCreated = callback;
    }

    onWireDeletedChanged(callback: (wireId: string) => void): void {
        this.onWireDeleted = callback;
    }

    onBlockSelectedChanged(callback: (block: Block | null) => void): void {
        this.onBlockSelected = callback;
    }

    onPulseAddedChanged(callback: (blockId: string) => void): void {
        this.onPulseAdded = callback;
    }

    onToolChanged(callback: (toolId: string) => void): void {
        this.onToolChangedCallback = callback;
    }

    onBlockInspected(callback: (block: Block, cx: number, cy: number) => void): void {
        this.onBlockInspectedCallback = callback;
    }

    onBlockUninspected(callback: () => void): void {
        this.onBlockUninspectedCallback = callback;
    }

    onMouseMove(callback: (x: number, y: number) => void): void {
        this.onMouseMoveCallback = callback;
    }

    updateEditProperty(key: string, value: any): void {
        const editTool = this.tools.get('edit') as EditTool;
        if (editTool) {
            editTool.updateProperty(key, value);
        }
    }

    clearBoard(): void {
        this.signalSystem.clearBoard();
        this.selectedBlockId = null;
        this.inspectedBlockId = null;
        this.onBlockSelected(null);
        this.onBlockUninspectedCallback();
    }

    exportCircuitData(): CircuitSaveData {
        return this.signalSystem.exportCircuit();
    }

    importCircuitData(data: CircuitSaveData, replace: boolean = true): void {
        if (replace) {
            this.clearBoard();
        }
        this.signalSystem.importCircuit(data);
    }

    getSelectedBlockType(): BlockType | null {
        const placeTool = this.tools.get('place') as PlaceTool;
        return placeTool?.getSelectedBlockType() || null;
    }

    getBlockCountByType(type: BlockType): number {
        return this.signalSystem.getBlockCountByType(type);
    }

    getBlockCountBySignal(type: BlockType, signal: number): number {
        return this.signalSystem.getBlockCountBySignal(type, signal);
    }

    getWireCount(): number {
        return this.signalSystem.getWireCount();
    }

    getBlockConnectionCount(blockId: string): number {
        return this.signalSystem.getBlockConnectionCount(blockId);
    }

    getCameraGridPosition(): { x: number; y: number } {
        const rect = this.canvas.getBoundingClientRect();
        const [worldX, worldY] = this.renderer.canvasToWorld(rect.width / 2, rect.height / 2);
        return {
            x: Math.round(worldX / 32),
            y: Math.round(worldY / 32)
        };
    }

    getBlockScreenCenter(block: Block): [number, number] {
        const bounds = block.getBounds();
        const centerX = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;
        return this.renderer.worldToCanvas(centerX, centerY);
    }
}
