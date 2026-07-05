import { GameEngine } from '../core/GameEngine';
import { Block } from '../core/Block';
import { BlockRegistry, BlockDefinition, BlockType } from '../core/BlockRegistry';
import { CircuitSaveData } from '../core/SignalSystem';
import { TutorialManager } from './TutorialManager';

interface SavedContraption {
    id: string;
    name: string;
    createdAt: number;
    data: CircuitSaveData;
}

const CONTRAPTIONS_STORAGE_KEY = 'simplecircuits.contraptions';

export class UIManager {
    private gameEngine: GameEngine;
    private blockPaletteContainer: HTMLElement;
    private toolsContainer: HTMLElement;
    private propertiesContainer: HTMLElement;
    private propertiesPanel: HTMLElement;
    private propertiesPointer: HTMLElement;
    private clearPopover: HTMLElement;
    private savePopover: HTMLElement;
    private contraptionsPanel: HTMLElement;
    private contraptionsList: HTMLElement;
    private coordinateReadout: HTMLElement;
    private openFileInput: HTMLInputElement;
    private editingBlock: Block | null = null;
    private pointerFrameId: number | null = null;
    private coordinateFrameId: number | null = null;
    private activeDropdown: HTMLElement | null = null;
    private tutorialManager: TutorialManager;

    // Documentation Modal elements
    private docsModalOverlay: HTMLElement;
    private docsCloseBtn: HTMLButtonElement;
    private helpButton: HTMLButtonElement;
    private helpDropdown: HTMLElement;
    private helpTutorialBtn: HTMLButtonElement;
    private helpDocsBtn: HTMLButtonElement;
    private helpBugReportBtn: HTMLButtonElement;

    // Bug report modal
    private bugReportOverlay: HTMLElement;

    // Selection toolbar
    private selectionToolbar: HTMLElement;
    private selectionCount: HTMLElement;
    private selectionDeleteBtn: HTMLButtonElement;
    private selectionPollId: number | null = null;

    // Single shared fixed tooltip that lives on <body> — escapes all overflow contexts
    private floatingTooltip: HTMLElement;

    constructor(gameEngine: GameEngine) {
        this.gameEngine = gameEngine;

        const paletteEl = document.getElementById('block-palette');
        const toolsEl = document.getElementById('tools-container');
        const contentEl = document.getElementById('properties-content');
        const panelEl = document.getElementById('properties-panel');
        const pointerEl = document.getElementById('properties-pointer');
        const clearPopoverEl = document.getElementById('clear-confirm-popover');
        const savePopoverEl = document.getElementById('save-popover');
        const contraptionsPanelEl = document.getElementById('contraptions-panel');
        const contraptionsListEl = document.getElementById('contraptions-list');
        const coordinateReadoutEl = document.getElementById('coordinate-readout');
        const openFileInputEl = document.getElementById('open-file-input') as HTMLInputElement | null;
        
        const docsModalOverlayEl = document.getElementById('docs-modal-overlay');
        const docsCloseBtnEl = document.getElementById('docs-close-btn') as HTMLButtonElement | null;
        const helpButtonEl = document.getElementById('help-button') as HTMLButtonElement | null;
        const helpDropdownEl = document.getElementById('help-dropdown');
        const helpTutorialBtnEl = document.getElementById('help-tutorial-button') as HTMLButtonElement | null;
        const helpDocsBtnEl = document.getElementById('help-docs-button') as HTMLButtonElement | null;
        const helpBugReportBtnEl = document.getElementById('help-bugreport-button') as HTMLButtonElement | null;
        
        const interactiveBtnEl = document.getElementById('interactive-mode-button') as HTMLButtonElement | null;
        const interactiveExitBtnEl = document.getElementById('interactive-exit-button') as HTMLButtonElement | null;

        const bugReportOverlayEl = document.getElementById('bugreport-modal-overlay');
        const selectionToolbarEl = document.getElementById('selection-toolbar');
        const selectionCountEl = document.getElementById('selection-count');
        const selectionDeleteBtnEl = document.getElementById('selection-delete-btn') as HTMLButtonElement | null;

        if (
            !paletteEl ||
            !toolsEl ||
            !contentEl ||
            !panelEl ||
            !pointerEl ||
            !clearPopoverEl ||
            !savePopoverEl ||
            !contraptionsPanelEl ||
            !contraptionsListEl ||
            !coordinateReadoutEl ||
            !openFileInputEl ||
            !docsModalOverlayEl ||
            !docsCloseBtnEl ||
            !helpButtonEl ||
            !helpDropdownEl ||
            !helpTutorialBtnEl ||
            !helpDocsBtnEl ||
            !helpBugReportBtnEl ||
            !interactiveBtnEl ||
            !interactiveExitBtnEl ||
            !bugReportOverlayEl ||
            !selectionToolbarEl ||
            !selectionCountEl ||
            !selectionDeleteBtnEl
        ) {
            throw new Error('Required UI elements not found');
        }

        this.blockPaletteContainer = paletteEl;
        this.toolsContainer = toolsEl;
        this.propertiesContainer = contentEl;
        this.propertiesPanel = panelEl;
        this.propertiesPointer = pointerEl;
        this.clearPopover = clearPopoverEl;
        this.savePopover = savePopoverEl;
        this.contraptionsPanel = contraptionsPanelEl;
        this.contraptionsList = contraptionsListEl;
        this.coordinateReadout = coordinateReadoutEl;
        this.openFileInput = openFileInputEl;
        this.docsModalOverlay = docsModalOverlayEl;
        this.docsCloseBtn = docsCloseBtnEl;
        this.helpButton = helpButtonEl;
        this.helpDropdown = helpDropdownEl;
        this.helpTutorialBtn = helpTutorialBtnEl;
        this.helpDocsBtn = helpDocsBtnEl;
        this.helpBugReportBtn = helpBugReportBtnEl;
        this.bugReportOverlay = bugReportOverlayEl;
        this.selectionToolbar = selectionToolbarEl;
        this.selectionCount = selectionCountEl;
        this.selectionDeleteBtn = selectionDeleteBtnEl;

        this.tutorialManager = new TutorialManager(this.gameEngine);

        // Create the shared floating tooltip element
        this.floatingTooltip = document.createElement('div');
        this.floatingTooltip.id = 'floating-tooltip';
        
        // Right-click inspection tooltip
        this.floatingTooltip.className = 'block-tooltip hidden';
        this.floatingTooltip.style.position = 'fixed';
        this.floatingTooltip.style.zIndex = '9999';
        this.floatingTooltip.style.pointerEvents = 'none';
        document.body.appendChild(this.floatingTooltip);

        this.buildBlockPalette();
        this.buildToolsPanel();
        this.buildContraptionsList();
        this.setupTopbarListeners(interactiveBtnEl, interactiveExitBtnEl);
        this.setupEventListeners();
        this.setupSelectionToolbar();
        this.startSelectionPoll();

        this.gameEngine.onBlockInspected((block, x, y) => this.showTooltip(block, x, y));
        this.gameEngine.onBlockUninspected(() => this.hideTooltip());

        window.addEventListener('resize', () => this.updatePropertiesPointer());
        this.startCoordinateTracking();

        this.updateToolsSelection(this.gameEngine.getCurrentToolId());
    }

    private showTooltip(block: Block, clientX: number, clientY: number): void {
        this.floatingTooltip.textContent = block.getName();
        this.floatingTooltip.classList.remove('hidden');
        
        // Position slightly above cursor
        this.floatingTooltip.style.left = `${clientX}px`;
        this.floatingTooltip.style.top = `${clientY - 30}px`;
        this.floatingTooltip.style.transform = 'translateX(-50%)';
    }

    private hideTooltip(): void {
        this.floatingTooltip.classList.add('hidden');
    }

    /**
     * Attach hover listeners that show/hide the shared fixed tooltip next to an item.
     * side: 'right' = tooltip appears to the right of the item (left sidebar)
     * 'left'  = tooltip appears to the left  (right sidebar)
     */
    private attachTooltip(item: HTMLElement, text: string, side: 'left' | 'right'): void {
        item.addEventListener('mouseenter', () => {
            const r = item.getBoundingClientRect();
            this.floatingTooltip.textContent = text;
            this.floatingTooltip.className = `ft-${side}`;

            // Position vertically centred on the item
            const tipH = 28; // approximate before render
            const top = r.top + r.height / 2;

            if (side === 'right') {
                this.floatingTooltip.style.left = `${r.right + 10}px`;
                this.floatingTooltip.style.right = 'auto';
            } else {
                this.floatingTooltip.style.right = `${window.innerWidth - r.left + 10}px`;
                this.floatingTooltip.style.left = 'auto';
            }
            this.floatingTooltip.style.top = `${top}px`;
            this.floatingTooltip.style.transform = 'translateY(-50%)';
            this.floatingTooltip.style.opacity = '1';
        });
        item.addEventListener('mouseleave', () => {
            this.floatingTooltip.style.opacity = '0';
        });
    }

    private buildBlockPalette(): void {
        this.blockPaletteContainer.innerHTML = '';

        const blocks = BlockRegistry.getAllDefinitions();
        for (const definition of blocks) {
            const item = document.createElement('div');
            item.className = 'block-item';

            const iconContainer = document.createElement('div');
            iconContainer.className = 'block-icon';

            if (definition.icon.endsWith('.svg')) {
                const img = document.createElement('img');
                img.src = definition.icon;
                img.alt = definition.name;
                iconContainer.appendChild(img);
            } else {
                iconContainer.textContent = definition.icon;
            }

            item.appendChild(iconContainer);
            // Right sidebar → tooltip opens to the LEFT
            this.attachTooltip(item, definition.name, 'left');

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
            { id: 'place', name: 'Place', icon: 'assets/icons/place-icon.svg', hotkey: '1/P' },
            { id: 'delete', name: 'Delete', icon: 'assets/icons/delete-icon.svg', hotkey: '2' },
            { id: 'wire', name: 'Wire', icon: 'assets/icons/wire-icon.svg', hotkey: '3' },
            { id: 'pulse', name: 'Pulse', icon: 'assets/icons/pulse-icon.svg', hotkey: '4' },
            { id: 'edit', name: 'Edit', icon: 'assets/icons/edit-icon.svg', hotkey: '5' },
            { id: 'select', name: 'Select', icon: 'assets/icons/selection-icon.svg', hotkey: '6' }
        ];

        for (const tool of tools) {
            const item = document.createElement('div');
            item.className = 'tool-item';
            item.id = `tool-${tool.id}`;

            const iconContainer = document.createElement('div');
            iconContainer.className = 'tool-icon';

            if (tool.icon.endsWith('.svg')) {
                const img = document.createElement('img');
                img.src = tool.icon;
                img.alt = tool.name;
                iconContainer.appendChild(img);
            } else {
                iconContainer.textContent = tool.icon;
            }

            item.appendChild(iconContainer);
            // Left sidebar → tooltip opens to the RIGHT
            this.attachTooltip(item, `${tool.name} (${tool.hotkey})`, 'right');

            item.addEventListener('click', () => {
                this.gameEngine.setCurrentTool(tool.id);
                this.updateToolsSelection(tool.id);
            });

            this.toolsContainer.appendChild(item);
        }

        this.updateToolsSelection(this.gameEngine.getCurrentToolId());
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
        this.gameEngine.onToolChanged((toolId) => {
            this.updateToolsSelection(toolId);
            if (toolId !== 'edit') {
                this.hidePropertiesPanel();
                return;
            }

            const selectedBlock = this.gameEngine.getSelectedBlock();
            if (selectedBlock) {
                this.showPropertiesPanel(selectedBlock);
            } else {
                this.hidePropertiesPanel();
            }
        });

        this.gameEngine.onBlockSelectedChanged((block) => {
            if (block && this.gameEngine.getCurrentToolId() === 'edit') {
                this.showPropertiesPanel(block);
            } else {
                this.hidePropertiesPanel();
            }
        });
    }

    private closeAllPopovers(): void {
        this.clearPopover.classList.add('hidden');
        this.savePopover.classList.add('hidden');
        if (this.activeDropdown) {
            this.activeDropdown.classList.add('hidden');
            this.activeDropdown = null;
        }
    }

    private setupTopbarListeners(interactiveBtn: HTMLButtonElement, interactiveExitBtn: HTMLButtonElement): void {
        document.getElementById('clear-board-button')?.addEventListener('click', () => {
            this.togglePopover(this.clearPopover);
        });

        document.getElementById('cancel-clear-button')?.addEventListener('click', () => {
            this.clearPopover.classList.add('hidden');
        });

        document.getElementById('confirm-clear-button')?.addEventListener('click', () => {
            this.gameEngine.clearBoard();
            this.clearPopover.classList.add('hidden');
        });

        document.getElementById('save-button')?.addEventListener('click', () => {
            this.togglePopover(this.savePopover);
        });

        document.getElementById('save-json-button')?.addEventListener('click', () => {
            this.saveToJson();
            this.savePopover.classList.add('hidden');
        });

        document.getElementById('save-contraption-button')?.addEventListener('click', () => {
            this.saveContraption();
            this.savePopover.classList.add('hidden');
        });

        const contraptionsBtn = document.getElementById('contraptions-button');
        if (contraptionsBtn) {
            contraptionsBtn.addEventListener('click', () => {
                this.closeAllPopovers();
                this.contraptionsPanel.classList.toggle('hidden');
                if (!this.contraptionsPanel.classList.contains('hidden')) {
                    this.buildContraptionsList();
                }
            });
        }

        // Help Dropdown
        this.helpButton.addEventListener('click', (e) => {
            e.stopPropagation();
            const wasHidden = this.helpDropdown.classList.contains('hidden');
            this.closeAllPopovers();
            if (wasHidden) {
                this.helpDropdown.classList.remove('hidden');
                this.activeDropdown = this.helpDropdown;
            }
        });

        this.helpTutorialBtn.addEventListener('click', () => {
            this.helpDropdown.classList.add('hidden');
            this.activeDropdown = null;
            this.tutorialManager.start();
        });

        this.helpDocsBtn.addEventListener('click', () => {
            this.helpDropdown.classList.add('hidden');
            this.activeDropdown = null;
            this.docsModalOverlay.classList.remove('hidden');
        });

        this.helpBugReportBtn.addEventListener('click', () => {
            this.helpDropdown.classList.add('hidden');
            this.activeDropdown = null;
            this.showBugReportModal();
        });

        this.docsCloseBtn.addEventListener('click', () => {
            this.docsModalOverlay.classList.add('hidden');
        });

        document.getElementById('open-button')?.addEventListener('click', () => {
            this.openFileInput.value = '';
            this.openFileInput.click();
        });

        this.openFileInput.addEventListener('change', () => {
            const file = this.openFileInput.files?.[0];
            if (file) {
                this.openJsonFile(file);
            }
        });

        document.getElementById('close-contraptions-button')?.addEventListener('click', () => {
            this.contraptionsPanel.classList.add('hidden');
            document.getElementById('contraptions-button')?.classList.remove('active');
        });

        // Interactive Mode
        interactiveBtn.addEventListener('click', () => {
            this.closeAllPopovers();
            document.body.classList.add('interactive-mode');
            interactiveExitBtn.classList.remove('hidden');
            this.gameEngine.setCurrentTool('pulse');
        });

        interactiveExitBtn.addEventListener('click', () => {
            document.body.classList.remove('interactive-mode');
            interactiveExitBtn.classList.add('hidden');
            // Re-apply previous tool selection visually
            const currentId = this.gameEngine.getCurrentToolId();
            this.updateToolsSelection(currentId);
        });

        document.getElementById('toggle-left-sidebar')?.addEventListener('click', () => {
            document.getElementById('left-sidebar')?.classList.toggle('hidden-left');
        });

        document.getElementById('toggle-right-sidebar')?.addEventListener('click', () => {
            document.getElementById('right-sidebar')?.classList.toggle('hidden-right');
        });

        document.getElementById('toggle-topbar')?.addEventListener('click', () => {
            document.getElementById('topbar')?.classList.toggle('hidden-top');
        });
    }

    private togglePopover(popover: HTMLElement): void {
        const isHidden = popover.classList.contains('hidden');
        this.clearPopover.classList.add('hidden');
        this.savePopover.classList.add('hidden');
        this.contraptionsPanel.classList.add('hidden');
        document.getElementById('contraptions-button')?.classList.remove('active');
        if (isHidden) {
            popover.classList.remove('hidden');
        }
    }

    private saveToJson(): void {
        const data = this.gameEngine.exportCircuitData();
        const jsonString = JSON.stringify(data, null, 2);

        // Use native dialog in Electron
        const api = (window as any).electronAPI;
        if (api?.isElectron) {
            api.saveJson(jsonString);
            return;
        }

        // Browser fallback
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `simplecircuits-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
        anchor.click();
        URL.revokeObjectURL(url);
    }

    private async openJsonFile(file?: File): Promise<void> {
        const api = (window as any).electronAPI;

        if (api?.isElectron) {
            const result = await api.openJson();
            if (!result.ok) return;
            try {
                const data = JSON.parse(result.content) as CircuitSaveData;
                this.gameEngine.importCircuitData(data, true);
            } catch {
                window.alert('That file could not be opened as a SimpleCircuits build.');
            }
            return;
        }

        // Browser fallback (file from <input>)
        if (!file) return;
        try {
            const text = await file.text();
            const data = JSON.parse(text) as CircuitSaveData;
            this.gameEngine.importCircuitData(data, true);
            } catch (error) {
            window.alert('That JSON could not be opened as a SimpleCircuits build.');
            console.error(error);
        }
    }

    private saveContraption(): void {
        // ALWAYS route contraptions save logic into LocalStorage shelf flow
        const contraptions = this.getContraptions();
        const defaultName = `Contraption ${contraptions.length + 1}`;
        
        this.savePopover.classList.add('hidden');
        
        this.showSaveModal(defaultName, (name: string) => {
            const existingIndex = contraptions.findIndex(c => c.name === name);
            
            const doSave = (replaceIndex: number) => {
                const newContraption = {
                    id: replaceIndex >= 0 ? contraptions[replaceIndex].id : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                    name,
                    createdAt: Date.now(),
                    data: this.gameEngine.exportCircuitData()
                };
                
                if (replaceIndex >= 0) {
                    contraptions[replaceIndex] = newContraption;
                } else {
                    contraptions.unshift(newContraption);
                }
                
                localStorage.setItem(CONTRAPTIONS_STORAGE_KEY, JSON.stringify(contraptions));
                this.buildContraptionsList();
                this.contraptionsPanel.classList.remove('hidden');
                document.getElementById('contraptions-button')?.classList.add('active');
            };

            if (existingIndex >= 0) {
                this.showOverwriteModal(() => doSave(existingIndex));
            } else {
                doSave(-1);
            }
        });
    }

    private showSaveModal(defaultName: string, onConfirm: (name: string) => void) {
        const overlay = document.getElementById('save-modal-overlay')!;
        const input = document.getElementById('save-modal-input') as HTMLInputElement;
        const confirmBtn = document.getElementById('save-modal-confirm')!;
        const cancelBtn = document.getElementById('save-modal-cancel')!;
        
        input.value = defaultName;
        overlay.classList.remove('hidden');
        input.focus();
        input.select();
        
        const cleanup = () => {
            overlay.classList.add('hidden');
            confirmBtn.removeEventListener('click', onConfirmClick);
            cancelBtn.removeEventListener('click', onCancelClick);
            input.removeEventListener('keydown', onKeyDown);
        };
        
        const onConfirmClick = () => {
            cleanup();
            onConfirm(input.value.trim() || defaultName);
        };
        
        const onCancelClick = () => {
            cleanup();
        };

        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Enter') onConfirmClick();
            if (e.key === 'Escape') onCancelClick();
        };
        
        confirmBtn.addEventListener('click', onConfirmClick);
        cancelBtn.addEventListener('click', onCancelClick);
        input.addEventListener('keydown', onKeyDown);
    }

    private buildContraptionsList(): void {
        const contraptions = this.getContraptions();
        this.contraptionsList.innerHTML = '';

        if (contraptions.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'property-value';
            empty.textContent = 'No saved contraptions';
            this.contraptionsList.appendChild(empty);
            return;
        }

        for (const contraption of contraptions) {
            const item = document.createElement('div');
            item.className = 'contraption-item';

            const info = document.createElement('div');
            info.className = 'contraption-info';
            const name = document.createElement('div');
            name.className = 'contraption-name';
            name.textContent = contraption.name;
            const meta = document.createElement('div');
            meta.className = 'contraption-meta';
            meta.textContent = `${contraption.data.blocks.length} blocks`;
            info.appendChild(name);
            info.appendChild(meta);

            const preview = document.createElement('div');
            preview.className = 'contraption-preview';
            
            const typesSet = new Set<BlockType>();
            for (const b of contraption.data.blocks) {
                typesSet.add(b.type as BlockType);
            }
            const uniqueTypes = Array.from(typesSet);
            const displayTypes = uniqueTypes.slice(0, 5);
            
            for (const type of displayTypes) {
                const def = BlockRegistry.getDefinition(type);
                if (def) {
                    const iconBox = document.createElement('div');
                    iconBox.className = 'contraption-preview-icon';
                    iconBox.title = def.name;
                    if (def.icon.endsWith('.svg')) {
                        const img = document.createElement('img');
                        img.src = def.icon;
                        iconBox.appendChild(img);
                    } else {
                        const span = document.createElement('span');
                        span.textContent = def.icon;
                        iconBox.appendChild(span);
                    }
                    preview.appendChild(iconBox);
                }
            }
            if (uniqueTypes.length > 5) {
                const more = document.createElement('div');
                more.className = 'contraption-preview-more';
                more.textContent = `+${uniqueTypes.length - 5}`;
                preview.appendChild(more);
            }

            const loadButton = document.createElement('button');
            loadButton.className = 'property-button contraption-load';
            loadButton.type = 'button';
            loadButton.textContent = 'Load';
            loadButton.addEventListener('click', () => {
                this.gameEngine.importCircuitData(contraption.data, true);
                this.contraptionsPanel.classList.add('hidden');
                document.getElementById('contraptions-button')?.classList.remove('active');
            });

            const actionsContainer = document.createElement('div');
            actionsContainer.className = 'contraption-actions';

            const menuBtn = document.createElement('button');
            menuBtn.className = 'contraption-menu-btn';
            menuBtn.innerHTML = '⋮';
            
            const dropdown = document.createElement('div');
            dropdown.className = 'dropdown-menu hidden';
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'dropdown-item danger';
            deleteBtn.textContent = 'Delete';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                dropdown.classList.add('hidden');
                if (this.activeDropdown === dropdown) this.activeDropdown = null;
                
                this.showDeleteModal(() => {
                    this.deleteContraption(contraption.id);
                });
            });
            
            dropdown.appendChild(deleteBtn);
            menuBtn.appendChild(dropdown);
            
            menuBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (this.activeDropdown && this.activeDropdown !== dropdown) {
                    this.activeDropdown.classList.add('hidden');
                }
                const isHidden = dropdown.classList.contains('hidden');
                if (isHidden) {
                    dropdown.classList.remove('hidden');
                    this.activeDropdown = dropdown;
                } else {
                    dropdown.classList.add('hidden');
                    if (this.activeDropdown === dropdown) this.activeDropdown = null;
                }
            });
            
            document.addEventListener('click', (e) => {
                if (!menuBtn.contains(e.target as Node)) {
                    dropdown.classList.add('hidden');
                    if (this.activeDropdown === dropdown) this.activeDropdown = null;
                }
            });

            actionsContainer.appendChild(menuBtn);

            item.appendChild(info);
            item.appendChild(preview);
            item.appendChild(loadButton);
            item.appendChild(actionsContainer);
            this.contraptionsList.appendChild(item);
        }
    }

    private deleteContraption(id: string): void {
        const contraptions = this.getContraptions().filter(c => c.id !== id);
        localStorage.setItem(CONTRAPTIONS_STORAGE_KEY, JSON.stringify(contraptions));
        this.buildContraptionsList();
    }

    private showDeleteModal(onConfirm: () => void) {
        const overlay = document.getElementById('delete-modal-overlay')!;
        const confirmBtn = document.getElementById('delete-modal-confirm')!;
        const cancelBtn = document.getElementById('delete-modal-cancel')!;
        
        overlay.classList.remove('hidden');
        
        const cleanup = () => {
            overlay.classList.add('hidden');
            confirmBtn.removeEventListener('click', onConfirmClick);
            cancelBtn.removeEventListener('click', onCancelClick);
        };
        
        const onConfirmClick = () => {
            cleanup();
            onConfirm();
        };
        
        const onCancelClick = () => {
            cleanup();
        };
        
        confirmBtn.addEventListener('click', onConfirmClick);
        cancelBtn.addEventListener('click', onCancelClick);
    }

    private showOverwriteModal(onConfirm: () => void) {
        const overlay = document.getElementById('overwrite-modal-overlay')!;
        const confirmBtn = document.getElementById('overwrite-modal-confirm')!;
        const cancelBtn = document.getElementById('overwrite-modal-cancel')!;
        
        overlay.classList.remove('hidden');
        
        const cleanup = () => {
            overlay.classList.add('hidden');
            confirmBtn.removeEventListener('click', onConfirmClick);
            cancelBtn.removeEventListener('click', onCancelClick);
        };
        
        const onConfirmClick = () => {
            cleanup();
            onConfirm();
        };
        
        const onCancelClick = () => {
            cleanup();
        };
        
        confirmBtn.addEventListener('click', onConfirmClick);
        cancelBtn.addEventListener('click', onCancelClick);
    }

    private getContraptions(): SavedContraption[] {
        try {
            const raw = localStorage.getItem(CONTRAPTIONS_STORAGE_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw) as SavedContraption[];
            if (!Array.isArray(parsed)) return [];
            return parsed.filter(item => item && item.data && Array.isArray(item.data.blocks));
        } catch {
            return [];
        }
    }

    private startCoordinateTracking(): void {
        if (this.coordinateFrameId) {
            cancelAnimationFrame(this.coordinateFrameId);
        }

        const updateCoordinates = () => {
            // Get mouse position relative to the canvas via input and camera systems
            const input = this.gameEngine.getInputManager ? this.gameEngine.getInputManager() : null;
            const camera = this.gameEngine.getCamera ? this.gameEngine.getCamera() : null;

            if (input && camera) {
                const mousePos = input.getMouseScreenPosition();
                const worldPos = camera.screenToWorld(mousePos.x, mousePos.y);
                
                // Assumes grid tile cells are 20 pixels wide. Modify division factor if custom
                const gridX = Math.floor(worldPos.x / 20);
                const gridY = Math.floor(worldPos.y / 20);

                if (this.coordinateReadout) {
                    this.coordinateReadout.textContent = `X: ${gridX}, Y: ${gridY}`;
                }
            } else {
                // Dynamic grid fallback system if dynamic elements uninitialized
                const position = this.gameEngine.getCameraGridPosition();
                this.coordinateReadout.textContent = `X: ${position.x} Y: ${position.y}`;
            }

            this.coordinateFrameId = requestAnimationFrame(updateCoordinates);
        };

        this.coordinateFrameId = requestAnimationFrame(updateCoordinates);
    }

    private showPropertiesPanel(block: Block): void {
        const def = BlockRegistry.getDefinition(block.type);
        if (!def) {
            this.hidePropertiesPanel();
            return;
        }

        this.editingBlock = block;
        this.propertiesPanel.classList.remove('hidden');
        this.propertiesPointer.classList.remove('hidden');
        this.propertiesContainer.innerHTML = '';

        const summary = document.createElement('div');
        summary.className = 'property-section';
        const title = document.createElement('div');
        title.className = 'property-title';
        title.textContent = def.name;
        const category = document.createElement('div');
        category.className = 'property-subtitle';
        category.textContent = `${def.category} block`;

        summary.appendChild(title);
        summary.appendChild(category);

        const details = document.createElement('div');
        details.className = 'property-section';
        const typeId = document.createElement('div');
        typeId.className = 'property-value';
        typeId.textContent = `Type ID: ${def.id}`;
        const instanceId = document.createElement('div');
        instanceId.className = 'property-value';
        instanceId.textContent = `Instance: ${block.id}`;
        const connections = document.createElement('div');
        connections.className = 'property-value';
        connections.textContent = `Connections: ${this.gameEngine.getBlockConnectionCount(block.id)}`;
        const description = document.createElement('div');
        description.className = 'property-value';
        description.textContent = def.description;

        details.appendChild(typeId);
        details.appendChild(instanceId);
        details.appendChild(connections);
        details.appendChild(description);

        const propertySection = document.createElement('div');
        propertySection.className = 'property-section';
        const propertyGrid = document.createElement('div');
        propertyGrid.className = `property-grid ${block.type === 'sound' ? 'sound-layout' : ''}`;
        propertySection.appendChild(propertyGrid);

        this.propertiesContainer.appendChild(summary);
        this.propertiesContainer.appendChild(details);
        this.propertiesContainer.appendChild(propertySection);

        // Block properties
        if (def.properties) {
            for (const [key, propDef] of Object.entries(def.properties)) {
                const group = document.createElement('div');
                group.className = 'property-group';
                if ((block.type === 'comment' && key === 'text') || (block.type === 'sound' && key === 'customFile')) {
                    group.classList.add('wide-property');
                }

                const label = document.createElement('div');
                label.className = 'property-label';
                label.textContent = propDef.label;
                group.appendChild(label);

                // --- LED color picker ---
                if (block.type === 'led' && key === 'color') {
                    const wrapper = document.createElement('div');
                    wrapper.style.display = 'flex';
                    wrapper.style.alignItems = 'center';
                    wrapper.style.gap = '8px';

                    const colorInput = document.createElement('input');
                    colorInput.type = 'color';
                    colorInput.className = 'property-input';
                    colorInput.style.width = '44px';
                    colorInput.style.height = '32px';
                    colorInput.style.padding = '2px';
                    colorInput.style.cursor = 'pointer';
                    colorInput.value = block.properties[key] || propDef.default;

                    const hexLabel = document.createElement('input');
                    hexLabel.type = 'text';
                    hexLabel.className = 'property-input';
                    hexLabel.style.flex = '1';
                    hexLabel.style.marginBottom = '0';
                    hexLabel.value = colorInput.value;

                    colorInput.addEventListener('input', () => {
                        hexLabel.value = colorInput.value;
                        this.gameEngine.updateEditProperty(key, colorInput.value);
                    });
                    hexLabel.addEventListener('change', () => {
                        const v = hexLabel.value.trim();
                        if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                            colorInput.value = v;
                            this.gameEngine.updateEditProperty(key, v);
                        }
                    });

                    wrapper.appendChild(colorInput);
                    wrapper.appendChild(hexLabel);
                    group.appendChild(wrapper);
                    propertyGrid.appendChild(group);
                    continue;
                }

                // --- Sound block: customFile gets a browse button ---
                if (block.type === 'sound' && key === 'customFile') {
                    const wrapper = document.createElement('div');
                    wrapper.style.display = 'flex';
                    wrapper.style.gap = '4px';

                    const fileInput = document.createElement('input');
                    fileInput.type = 'text';
                    fileInput.className = 'property-input';
                    fileInput.style.flex = '1';
                    fileInput.style.marginBottom = '0';
                    fileInput.placeholder = 'URL or browse →';
                    fileInput.value = block.properties[key] || '';

                    const browseBtn = document.createElement('button');
                    browseBtn.className = 'property-button';
                    browseBtn.style.width = 'auto';
                    browseBtn.style.padding = '4px 8px';
                    browseBtn.style.marginBottom = '0';
                    browseBtn.textContent = '📂';
                    browseBtn.title = 'Browse local file';

                    const hiddenFile = document.createElement('input');
                    hiddenFile.type = 'file';
                    hiddenFile.accept = 'audio/*';
                    hiddenFile.style.display = 'none';

                    hiddenFile.addEventListener('change', () => {
                        const file = hiddenFile.files?.[0];
                        if (!file) return;
                        const url = URL.createObjectURL(file);
                        fileInput.value = url;
                        this.gameEngine.updateEditProperty(key, url);
                        // Also auto-switch preset to 'custom'
                        this.gameEngine.updateEditProperty('preset', 'custom');
                    });

                    browseBtn.addEventListener('click', () => hiddenFile.click());
                    fileInput.addEventListener('change', () => {
                        this.gameEngine.updateEditProperty(key, fileInput.value);
                    });

                    wrapper.appendChild(fileInput);
                    wrapper.appendChild(browseBtn);
                    wrapper.appendChild(hiddenFile);
                    group.appendChild(wrapper);
                    propertyGrid.appendChild(group);
                    continue;
                }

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
                } else if (block.type === 'comment' && key === 'text') {
                    // Use a textarea for comment text so newlines work
                    input = document.createElement('textarea');
                    (input as HTMLTextAreaElement).className = 'property-input';
                    (input as HTMLTextAreaElement).rows = 5;
                    (input as HTMLTextAreaElement).style.resize = 'vertical';
                    (input as HTMLTextAreaElement).value = block.properties[key] ?? propDef.default;
                } else {
                    input = document.createElement('input');
                    (input as HTMLInputElement).type = 'text';
                    (input as HTMLInputElement).className = 'property-input';
                    (input as HTMLInputElement).value = block.properties[key] || propDef.default;
                }

                // Use 'input' event for live updates (textarea needs this for comment resize)
                input.addEventListener('input', (e) => {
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
                propertyGrid.appendChild(group);
            }
        } else {
            const empty = document.createElement('div');
            empty.className = 'property-value';
            empty.textContent = 'No custom properties';
            propertyGrid.appendChild(empty);
        }

        this.updatePropertiesPointer();
        this.startPointerTracking();
    }

    private hidePropertiesPanel(): void {
        this.editingBlock = null;
        this.propertiesPanel.classList.add('hidden');
        this.propertiesPointer.classList.add('hidden');
        this.stopPointerTracking();
    }

    private updatePropertiesPointer(): void {
        if (!this.editingBlock || this.propertiesPanel.classList.contains('hidden')) return;

        const [blockX, blockY] = this.gameEngine.getBlockScreenCenter(this.editingBlock);
        const panelRect = this.propertiesPanel.getBoundingClientRect();
        const panelX = panelRect.left;
        const panelY = panelRect.top;
        const dx = panelX - blockX;
        const dy = panelY - blockY;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;

        this.propertiesPointer.style.left = `${blockX}px`;
        this.propertiesPointer.style.top = `${blockY}px`;
        this.propertiesPointer.style.width = `${length}px`;
        this.propertiesPointer.style.transform = `rotate(${angle}deg)`;
    }

    private startPointerTracking(): void {
        if (this.pointerFrameId !== null) return;
        const track = () => {
            this.updatePropertiesPointer();
            this.pointerFrameId = requestAnimationFrame(track);
        };
        this.pointerFrameId = requestAnimationFrame(track);
    }

    private stopPointerTracking(): void {
        if (this.pointerFrameId === null) return;
        cancelAnimationFrame(this.pointerFrameId);
        this.pointerFrameId = null;
    }

    getCurrentToolId(): string {
        return this.gameEngine.getCurrentToolId();
    }

    // ── Bug Report Modal ──────────────────────────────────────────────────────

    private showBugReportModal(): void {
        const overlay = this.bugReportOverlay;
        const descInput = document.getElementById('bugreport-description') as HTMLTextAreaElement;
        const stepsInput = document.getElementById('bugreport-steps') as HTMLTextAreaElement;
        const statusEl = document.getElementById('bugreport-status')!;
        const submitBtn = document.getElementById('bugreport-submit')!;
        const cancelBtn = document.getElementById('bugreport-cancel')!;

        descInput.value = '';
        stepsInput.value = '';
        statusEl.textContent = '';
        overlay.classList.remove('hidden');
        descInput.focus();

        const cleanup = () => {
            overlay.classList.add('hidden');
            submitBtn.removeEventListener('click', onSubmit);
            cancelBtn.removeEventListener('click', onCancel);
        };

        const onSubmit = () => {
            const description = descInput.value.trim();
            const steps = stepsInput.value.trim();
            if (!description) {
                statusEl.textContent = 'Please describe the bug.';
                statusEl.style.color = '#ff4444';
                return;
            }

            statusEl.textContent = 'Submitting...';
            statusEl.style.color = '#00ff00';

            const report = {
                description,
                steps,
                userAgent: navigator.userAgent,
                timestamp: new Date().toISOString(),
                circuitData: this.gameEngine.exportCircuitData()
            };

            // Build a readable text file
            const lines = [
                '=== SimpleCircuits Bug Report ===',
                `Timestamp:   ${report.timestamp}`,
                `User Agent:  ${report.userAgent}`,
                '',
                '--- Description ---',
                description,
                '',
                '--- Steps to Reproduce ---',
                steps || '(none provided)',
                '',
                '--- Circuit Data (JSON) ---',
                JSON.stringify(report.circuitData, null, 2)
            ];
            const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `bugreport-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`;
            a.click();
            URL.revokeObjectURL(url);

            statusEl.textContent = '✓ Report downloaded!';
            statusEl.style.color = '#00ff00';
            setTimeout(cleanup, 1200);
        };

        const onCancel = () => cleanup();

        submitBtn.addEventListener('click', onSubmit);
        cancelBtn.addEventListener('click', onCancel);
    }

    // ── Selection Toolbar ─────────────────────────────────────────────────────

    private setupSelectionToolbar(): void {
        this.selectionDeleteBtn.addEventListener('click', () => {
            const tool = this.gameEngine.getCurrentTool();
            const selectedIds = (tool as any)?.getSelectedBlockIds?.() || [];
            for (const id of selectedIds) {
                const block = this.gameEngine.getSignalSystem().getBlock(id);
                if (!block) continue;
                // Delete wires connected to this block
                const allWires = this.gameEngine.getSignalSystem().getAllWires();
                for (const wire of allWires) {
                    if (wire.fromBlockId === id || wire.toBlockId === id) {
                        this.gameEngine.getSignalSystem().removeWire(wire.id);
                    }
                }
                this.gameEngine.getSignalSystem().removeBlock(id);
            }
            // Clear selection
            if ((tool as any)?.getSelectedBlockIds) {
                const selSet = (tool as any).selectedBlockIds;
                if (selSet && selSet.clear) selSet.clear();
            }
        });
    }

    private startSelectionPoll(): void {
        if (this.selectionPollId !== null) return;
        const poll = () => {
            const tool = this.gameEngine.getCurrentTool();
            const toolId = this.gameEngine.getCurrentToolId();
            if (toolId === 'select') {
                const selectedIds = (tool as any)?.getSelectedBlockIds?.() || [];
                if (selectedIds.length > 0) {
                    this.selectionCount.textContent = `${selectedIds.length} selected`;
                    this.selectionToolbar.classList.add('visible');
                } else {
                    this.selectionToolbar.classList.remove('visible');
                }
            } else {
                this.selectionToolbar.classList.remove('visible');
            }
            this.selectionPollId = requestAnimationFrame(poll);
        };
        this.selectionPollId = requestAnimationFrame(poll);
    }
}