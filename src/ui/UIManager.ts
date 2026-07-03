import { GameEngine } from '../core/GameEngine';
import { Block } from '../core/Block';
import { BlockRegistry, BlockDefinition, BlockType } from '../core/BlockRegistry';

export class UIManager {
    private gameEngine: GameEngine;
    private blockPaletteContainer: HTMLElement;
    private toolsContainer: HTMLElement;
    private propertiesPanel: HTMLElement;
    private propertiesContent: HTMLElement;

    constructor(gameEngine: GameEngine) {
        this.gameEngine = gameEngine;

        const paletteEl = document.getElementById('block-palette');
        const toolsEl = document.getElementById('tools-container');
        const panelEl = document.getElementById('properties-panel');
        const contentEl = document.getElementById('properties-content');

        if (!paletteEl || !toolsEl || !panelEl || !contentEl) {
            throw new Error('Required UI elements not found');
        }

        this.blockPaletteContainer = paletteEl;
        this.toolsContainer = toolsEl;
        this.propertiesPanel = panelEl;
        this.propertiesContent = contentEl;

        this.buildBlockPalette();
        this.buildToolsPanel();
        this.setupEventListeners();
    }

    private buildBlockPalette(): void {
        this.blockPaletteContainer.innerHTML = '';

        const blocks = BlockRegistry.getAllDefinitions();
        for (const definition of blocks) {
            const item = document.createElement('div');
            item.className = 'block-item';
            // Create icon container
            const iconContainer = document.createElement('div');
            iconContainer.className = 'block-icon';
            
            if (definition.icon.endsWith('.svg')) {
                const img = document.createElement('img');
                img.src = definition.icon;
                img.alt = definition.name;
                img.style.width = '24px';
                img.style.height = '24px';
                iconContainer.appendChild(img);
            } else {
                iconContainer.textContent = definition.icon;
                iconContainer.style.fontSize = '20px';
            }
            
            const tooltip = document.createElement('div');
            tooltip.className = 'tooltip';
            tooltip.textContent = definition.name;
            
            item.appendChild(iconContainer);
            item.appendChild(tooltip);

            item.addEventListener('click', () => {
                this.gameEngine.setSelectedBlockType(definition.type);
                this.updateBlockPaletteSelection(definition.type);
            });

            this.blockPaletteContainer.appendChild(item);
        }
    }

    private buildToolsPanel(): void {
        this.toolsContainer.innerHTML = '';

        const tools = [
            { id: 'place', name: 'Place', icon: 'assets/icons/place-icon.svg', hotkey: 'P' },
            { id: 'delete', name: 'Delete', icon: 'assets/icons/delete-icon.svg', hotkey: '2' },
            { id: 'wire', name: 'Wire', icon: 'assets/icons/wire-icon.svg', hotkey: '3' },
            { id: 'pulse', name: 'Pulse', icon: 'assets/icons/pulse-icon.svg', hotkey: '4' },
            { id: 'edit', name: 'Edit', icon: 'assets/icons/edit-icon.svg', hotkey: '5' }
        ];

        for (const tool of tools) {
            const item = document.createElement('div');
            item.className = 'tool-item';
            item.id = `tool-${tool.id}`;
            
            // Create icon container
            const iconContainer = document.createElement('div');
            iconContainer.className = 'tool-icon';
            
            if (tool.icon.endsWith('.svg')) {
                const img = document.createElement('img');
                img.src = tool.icon;
                img.alt = tool.name;
                img.style.width = '24px';
                img.style.height = '24px';
                iconContainer.appendChild(img);
            } else {
                iconContainer.textContent = tool.icon;
            }
            
            const tooltip = document.createElement('div');
            tooltip.className = 'tooltip';
            tooltip.textContent = `${tool.name} (${tool.hotkey})`;
            
            item.appendChild(iconContainer);
            item.appendChild(tooltip);

            item.addEventListener('click', () => {
                this.gameEngine.setCurrentTool(tool.id);
                this.updateToolsSelection(tool.id);
            });

            this.toolsContainer.appendChild(item);
        }

        // Select default tool
        this.updateToolsSelection('place');
    }

    private updateBlockPaletteSelection(type: BlockType): void {
        const items = this.blockPaletteContainer.querySelectorAll('.block-item');
        const blocks = BlockRegistry.getAllDefinitions();

        items.forEach((item, index) => {
            if (blocks[index]?.type === type) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    private updateToolsSelection(toolId: string): void {
        const items = this.toolsContainer.querySelectorAll('.tool-item');
        items.forEach((item) => {
            if (item.id === `tool-${toolId}`) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    private setupEventListeners(): void {
        this.gameEngine.onBlockSelectedChanged((block) => {
            if (block) {
                this.showPropertiesPanel(block);
            } else {
                this.hidePropertiesPanel();
            }
        });
    }

    private showPropertiesPanel(block: Block): void {
        this.propertiesPanel.classList.remove('hidden');
        this.propertiesContent.innerHTML = '';

        const def = BlockRegistry.getDefinition(block.type);
        if (!def) return;

        // Block header
        const header = document.createElement('div');
        header.className = 'property-group';
        header.innerHTML = `
            <div class="property-label">Block Info</div>
            <div class="property-value"><strong>${def.name}</strong></div>
            <div class="property-value">ID: ${block.id}</div>
        `;
        this.propertiesContent.appendChild(header);

        // Block properties
        if (def.properties) {
            for (const [key, propDef] of Object.entries(def.properties)) {
                const group = document.createElement('div');
                group.className = 'property-group';

                const label = document.createElement('div');
                label.className = 'property-label';
                label.textContent = propDef.label;
                group.appendChild(label);

                let input: HTMLElement;

                if (propDef.type === 'select') {
                    input = document.createElement('select');
                    (input as HTMLSelectElement).className = 'property-input';
                    for (const option of propDef.options || []) {
                        const opt = document.createElement('option');
                        opt.value = option;
                        opt.textContent = option;
                        (input as HTMLSelectElement).appendChild(opt);
                    }
                    (input as HTMLSelectElement).value = block.properties[key] || propDef.default;
                } else if (propDef.type === 'boolean') {
                    input = document.createElement('input');
                    (input as HTMLInputElement).type = 'checkbox';
                    (input as HTMLInputElement).className = 'property-input';
                    (input as HTMLInputElement).checked = block.properties[key] || propDef.default;
                } else if (propDef.type === 'number') {
                    input = document.createElement('input');
                    (input as HTMLInputElement).type = 'number';
                    (input as HTMLInputElement).className = 'property-input';
                    if (propDef.min !== undefined) {
                        (input as HTMLInputElement).min = String(propDef.min);
                    }
                    if (propDef.max !== undefined) {
                        (input as HTMLInputElement).max = String(propDef.max);
                    }
                    (input as HTMLInputElement).value = String(block.properties[key] || propDef.default);
                } else {
                    input = document.createElement('input');
                    (input as HTMLInputElement).type = 'text';
                    (input as HTMLInputElement).className = 'property-input';
                    (input as HTMLInputElement).value = block.properties[key] || propDef.default;
                }

                input.addEventListener('change', (e) => {
                    let value: any;
                    if (propDef.type === 'boolean') {
                        value = (e.target as HTMLInputElement).checked;
                    } else if (propDef.type === 'number') {
                        value = parseFloat((e.target as HTMLInputElement).value);
                    } else {
                        value = (e.target as HTMLInputElement).value;
                    }

                    this.gameEngine.updateEditProperty(key, value);
                });

                group.appendChild(input);
                this.propertiesContent.appendChild(group);
            }
        }
    }

    private hidePropertiesPanel(): void {
        this.propertiesPanel.classList.add('hidden');
    }

    getCurrentToolId(): string {
        return this.gameEngine.getCurrentToolId();
    }
}
