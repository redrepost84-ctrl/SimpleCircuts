import { GameEngine } from '../core/GameEngine';

export interface TutorialStep {
    title: string;
    body: string;
    /** Where to position the speech bubble. Defaults to center. */
    position?: { top?: string; left?: string; right?: string; bottom?: string; transform?: string };
    /** If set, darken everything EXCEPT this element id. */
    spotlightId?: string;
    /** If set, the Next button is disabled until this predicate returns true. */
    completionCheck?: () => boolean;
    /** If set, run this action when the step is entered (e.g. switch tool). */
    onEnter?: () => void;
}

export class TutorialManager {
    private gameEngine: GameEngine;
    private steps: TutorialStep[] = [];
    private currentStep = 0;
    private active = false;

    // DOM elements
    private overlay: HTMLElement;
    private spotlight: HTMLElement;
    private box: HTMLElement;
    private titleEl: HTMLElement;
    private bodyEl: HTMLElement;
    private backBtn: HTMLButtonElement;
    private nextBtn: HTMLButtonElement;
    private exitBtn: HTMLButtonElement;
    private stepCounter: HTMLElement;

    // Cancel-confirm modal
    private cancelOverlay: HTMLElement;
    private cancelConfirmBtn: HTMLButtonElement;
    private cancelCancelBtn: HTMLButtonElement;

    private completionInterval: number | null = null;

    // Dragging state
    private isDragging = false;
    private dragStartX = 0;
    private dragStartY = 0;
    private boxStartX = 0;
    private boxStartY = 0;
    private hasUserMoved = false;
    private currentSpotlightId: string | null = null;

    constructor(gameEngine: GameEngine) {
        this.gameEngine = gameEngine;
        this.overlay = document.getElementById('tutorial-overlay')!;
        this.spotlight = document.getElementById('tutorial-spotlight')!;
        this.box = document.getElementById('tutorial-box')!;
        this.titleEl = document.getElementById('tutorial-title')!;
        this.bodyEl = document.getElementById('tutorial-body')!;
        this.backBtn = document.getElementById('tutorial-back')! as HTMLButtonElement;
        this.nextBtn = document.getElementById('tutorial-next')! as HTMLButtonElement;
        this.exitBtn = document.getElementById('tutorial-exit')! as HTMLButtonElement;
        this.stepCounter = document.getElementById('tutorial-step-counter')!;
        this.cancelOverlay = document.getElementById('tutorial-cancel-overlay')!;
        this.cancelConfirmBtn = document.getElementById('tutorial-cancel-confirm')! as HTMLButtonElement;
        this.cancelCancelBtn = document.getElementById('tutorial-cancel-cancel')! as HTMLButtonElement;

        this.buildSteps();
        this.attachListeners();
    }

    private buildSteps(): void {
        this.steps = [
            // ---- Welcome ----
            {
                title: 'Welcome to SimpleCircuits!',
                body: 'This tutorial will walk you through the basics of building circuits — from placing your first block all the way to constructing a working logic gate circuit.\n\nPress Next to begin!',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
            },

            // ---- The Canvas ----
            {
                title: 'The Canvas',
                body: 'The large white area in the center is your canvas — your workspace.\n\nYou can scroll to zoom in and out, and click & drag on empty space to pan around.',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
                spotlightId: 'main-container',
            },

            // ---- The Topbar ----
            {
                title: 'The Topbar',
                body: 'At the top of the screen is the Topbar. It contains quick actions:\n\n• Clear — wipe the canvas\n• Save — export your circuit\n• Open — load a circuit file\n• Contraptions — save/load mini-circuits\n• Help — you\'re here!',
                position: { top: '70px', left: '50%', transform: 'translateX(-50%)' },
                spotlightId: 'topbar',
            },

            // ---- The Left Sidebar (Tools) ----
            {
                title: 'Tools Sidebar',
                body: 'On the left side you\'ll find the Tools sidebar.\n\nEach tool has a keyboard shortcut:\n• P — Place (place blocks)\n• 2 — Delete\n• 3 — Wire\n• 4 — Pulse\n• 5 — Edit\n• 6 — Select\n\nWe\'ll use these throughout the tutorial.',
                position: { top: '50%', left: '170px', transform: 'translateY(-50%)' },
                spotlightId: 'left-sidebar',
            },

            // ---- The Right Sidebar (Blocks) ----
            {
                title: 'Block Palette',
                body: 'On the right side is the Block Palette.\n\nThis is where all your blocks live — logic gates, outputs, inputs, and more.\n\nHover over any block to see its name. Click one to select it, then switch to the Place tool to drop it on the canvas.',
                position: { top: '50%', right: '170px', transform: 'translateY(-50%)' },
                spotlightId: 'right-sidebar',
            },

            // ---- Place tool ----
            {
                title: 'Step 1: Select the Place Tool',
                body: 'Let\'s place your first block!\n\nFirst, press P (or click the Place tool icon in the left sidebar) to activate the Place tool.\n\nThe Place tool lets you drop blocks onto the canvas.',
                position: { top: '50%', left: '170px', transform: 'translateY(-50%)' },
                spotlightId: 'left-sidebar',
                onEnter: () => {},
                completionCheck: () => this.gameEngine.getCurrentToolId() === 'place',
            },

            // ---- Select a block from palette ----
            {
                title: 'Step 2: Pick a Block — Toggle',
                body: 'Now look at the Block Palette on the right.\n\nClick the Toggle block (it looks like a dark square). The Toggle is an on/off switch — the perfect input for your first circuit!',
                position: { top: '50%', right: '170px', transform: 'translateY(-50%)' },
                spotlightId: 'right-sidebar',
                completionCheck: () => this.gameEngine.getSelectedBlockType() === 'toggle',
            },

            // ---- Place a Toggle ----
            {
                title: 'Step 3: Place the Toggle',
                body: 'Great! Now click anywhere on the canvas to place the Toggle block.\n\nTip: You can place multiple blocks by clicking multiple times!',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
                spotlightId: 'main-container',
                completionCheck: () => this.gameEngine.getBlockCountByType('toggle') >= 1,
            },

            // ---- Place an LED ----
            {
                title: 'Step 4: Place an LED',
                body: 'Perfect! Now click the LED block in the right palette.\n\nThen click on the canvas to place it near your Toggle. The LED lights up when it receives a signal!',
                position: { top: '50%', right: '170px', transform: 'translateY(-50%)' },
                completionCheck: () => this.gameEngine.getBlockCountByType('led') >= 1,
            },

            // ---- Wire tool ----
            {
                title: 'Step 5: Select the Wire Tool',
                body: 'Now let\'s connect the Toggle to the LED with a wire!\n\nPress 3 (or click the Wire tool in the left sidebar) to activate the Wire tool.',
                position: { top: '50%', left: '170px', transform: 'translateY(-50%)' },
                spotlightId: 'left-sidebar',
                completionCheck: () => this.gameEngine.getCurrentToolId() === 'wire',
            },

            // ---- Draw a wire ----
            {
                title: 'Step 6: Connect Toggle → LED',
                body: 'Click on the Toggle block first, then click on the LED to draw a wire between them.\n\nThe wire carries signal from one block to the other. If you click empty space, the wire will be cancelled — just try again!',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
                spotlightId: 'main-container',
                completionCheck: () => this.gameEngine.getWireCount() >= 1,
            },

            // ---- Pulse tool ----
            {
                title: 'Step 7: Activate Your Circuit!',
                body: 'Your circuit is wired up! Now let\'s activate it.\n\nPress 4 (or click the Pulse tool) to switch to the Pulse tool, then click on the Toggle block.\n\nThis flips the Toggle ON. You should see the LED light up!',
                position: { top: '50%', left: '170px', transform: 'translateY(-50%)' },
                completionCheck: () => this.gameEngine.getBlockCountBySignal('toggle', 1) >= 1,
            },

            // ---- Toggle off ----
            {
                title: 'Nice Work!',
                body: 'The LED is lit — your first circuit works!\n\nPulse the Toggle again to turn it off and watch the LED go dark. The Toggle remembers its state until you flip it again.',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
            },

            // ---- Logic gates intro ----
            {
                title: 'Logic Gates',
                body: 'Now let\'s explore Logic Gates — the heart of SimpleCircuits.\n\nLogic gates take input signals and produce an output based on rules:\n\n• AND — outputs 1 only if ALL inputs are 1\n• OR  — outputs 1 if ANY input is 1\n• XOR — outputs 1 if an ODD number of inputs are 1\n• NOR — outputs 1 only if NO inputs are 1\n• NAND — outputs 1 unless ALL inputs are 1',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
            },

            // ---- Build AND gate ----
            {
                title: 'Build a Simple AND Gate',
                body: 'Let\'s build a 2-input AND gate:\n\n1. Place 2 Toggle blocks (your inputs)\n2. Place 1 AND block\n3. Place 1 LED (your output)\n\nWire both Toggles → AND, then AND → LED.\n\nThe LED will only light up when BOTH toggles are ON!',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
                completionCheck: () =>
                    this.gameEngine.getBlockCountByType('toggle') >= 2 &&
                    this.gameEngine.getBlockCountByType('and') >= 1 &&
                    this.gameEngine.getBlockCountByType('led') >= 1 &&
                    this.gameEngine.getWireCount() >= 3,
            },

            // ---- Test AND gate ----
            {
                title: 'Test Your AND Gate!',
                body: 'Switch to the Pulse tool (press 4) and try different combinations:\n\n• Toggle 1 only → LED stays OFF\n• Toggle 2 only → LED stays OFF\n• Both Toggles ON → LED lights UP!\n\nThat\'s a real AND gate in action.',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
            },

            // ---- Saving ----
            {
                title: 'Save Your Work',
                body: 'Great work! Before you forget — save your circuit.\n\nClick Save in the topbar. You can:\n\n• Save to JSON — exports a file you can share\n• Save Contraption — saves to your local library for reuse\n\nContraptions are perfect for building reusable sub-circuits!',
                position: { top: '70px', left: '50%', transform: 'translateX(-50%)' },
                spotlightId: 'topbar',
            },

            // ---- What\'s next ----
            {
                title: 'You\'re Ready!',
                body: 'You\'ve learned the fundamentals:\n\n✓ Placing blocks\n✓ Drawing wires\n✓ Using Toggles and LEDs\n✓ Logic gates\n✓ Saving your work\n\nFrom here, try combining gates to build a half-adder, a counter, or even a tiny CPU. Open the Documentation (Help → Documentation) anytime to look up what each block does.\n\nHappy building! ⚡',
                position: { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' },
            },
        ];
    }

    private attachListeners(): void {
        this.nextBtn.addEventListener('click', () => this.goNext());
        this.backBtn.addEventListener('click', () => this.goBack());
        this.exitBtn.addEventListener('click', () => this.promptExit());
        this.cancelConfirmBtn.addEventListener('click', () => this.confirmExit());
        this.cancelCancelBtn.addEventListener('click', () => this.closeCancelModal());

        // Dragging logic
        this.titleEl.addEventListener('mousedown', (e) => {
            this.isDragging = true;
            this.dragStartX = e.clientX;
            this.dragStartY = e.clientY;
            
            const rect = this.box.getBoundingClientRect();
            this.boxStartX = rect.left;
            this.boxStartY = rect.top;

            // Remove transform so we can position purely via top/left
            this.box.style.transform = 'none';
            this.box.style.left = `${this.boxStartX}px`;
            this.box.style.top = `${this.boxStartY}px`;
            this.box.style.right = 'auto';
            this.box.style.bottom = 'auto';
            this.hasUserMoved = true;
            this.box.classList.add('dragging');
            
            document.body.style.userSelect = 'none'; // Prevent text selection while dragging
        });

        window.addEventListener('mousemove', (e) => {
            if (!this.isDragging) return;

            const deltaX = e.clientX - this.dragStartX;
            const deltaY = e.clientY - this.dragStartY;

            let newLeft = this.boxStartX + deltaX;
            let newTop = this.boxStartY + deltaY;

            // Constrain to screen bounds
            const rect = this.box.getBoundingClientRect();
            if (newLeft < 0) newLeft = 0;
            if (newTop < 0) newTop = 0;
            if (newLeft + rect.width > window.innerWidth) newLeft = window.innerWidth - rect.width;
            if (newTop + rect.height > window.innerHeight) newTop = window.innerHeight - rect.height;

            this.box.style.left = `${newLeft}px`;
            this.box.style.top = `${newTop}px`;
        });

        window.addEventListener('mouseup', () => {
            if (this.isDragging) {
                this.isDragging = false;
                this.box.classList.remove('dragging');
                document.body.style.userSelect = '';
            }
        });

        window.addEventListener('resize', () => {
            if (!this.active) return;
            if (this.currentSpotlightId) {
                this.applySpotlight(this.currentSpotlightId);
            }
            if (this.hasUserMoved) {
                const rect = this.box.getBoundingClientRect();
                let newLeft = rect.left;
                let newTop = rect.top;
                if (newLeft + rect.width > window.innerWidth) newLeft = window.innerWidth - rect.width;
                if (newTop + rect.height > window.innerHeight) newTop = window.innerHeight - rect.height;
                if (newLeft < 0) newLeft = 0;
                if (newTop < 0) newTop = 0;
                this.box.style.left = `${newLeft}px`;
                this.box.style.top = `${newTop}px`;
            }
        });
    }

    start(): void {
        this.currentStep = 0;
        this.active = true;
        this.hasUserMoved = false;
        this.box.style.top = '';
        this.box.style.left = '';
        this.box.style.right = '';
        this.box.style.bottom = '';
        this.box.style.transform = '';
        this.overlay.classList.remove('hidden');
        this.showStep(0);
    }

    stop(): void {
        this.active = false;
        this.currentSpotlightId = null;
        this.overlay.classList.add('hidden');
        this.cancelOverlay.classList.add('hidden');
        this.clearSpotlight();
        this.stopCompletionCheck();
    }

    isActive(): boolean {
        return this.active;
    }

    private showStep(index: number): void {
        const step = this.steps[index];
        this.stopCompletionCheck();

        // Set text
        this.titleEl.textContent = step.title;
        this.bodyEl.textContent = step.body;
        this.stepCounter.textContent = `${index + 1} / ${this.steps.length}`;

        // Apply position (only if user hasn't dragged it manually)
        if (!this.hasUserMoved) {
            const pos = step.position ?? { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
            this.box.style.top = pos.top ?? '';
            this.box.style.left = pos.left ?? '';
            this.box.style.right = pos.right ?? '';
            this.box.style.bottom = pos.bottom ?? '';
            this.box.style.transform = pos.transform ?? '';
        } else {
            // Ensure box stays in bounds if screen resized
            const rect = this.box.getBoundingClientRect();
            let newLeft = rect.left;
            let newTop = rect.top;
            if (newLeft + rect.width > window.innerWidth) newLeft = window.innerWidth - rect.width;
            if (newTop + rect.height > window.innerHeight) newTop = window.innerHeight - rect.height;
            if (newLeft < 0) newLeft = 0;
            if (newTop < 0) newTop = 0;
            this.box.style.left = `${newLeft}px`;
            this.box.style.top = `${newTop}px`;
        }

        // Spotlight
        this.clearSpotlight();
        if (step.spotlightId) {
            this.currentSpotlightId = step.spotlightId;
            this.applySpotlight(step.spotlightId);
        } else {
            this.currentSpotlightId = null;
        }

        // Navigation buttons
        this.backBtn.disabled = index === 0;
        if (step.completionCheck) {
            this.nextBtn.disabled = true;
            this.nextBtn.title = 'Complete the task above to continue';
            this.startCompletionCheck(step.completionCheck);
        } else {
            this.nextBtn.disabled = false;
            this.nextBtn.title = '';
        }

        // Last step: change Next to Finish
        if (index === this.steps.length - 1) {
            this.nextBtn.textContent = 'Finish ✓';
            this.nextBtn.disabled = false;
        } else {
            this.nextBtn.textContent = 'Next →';
        }

        // onEnter hook
        step.onEnter?.();
    }

    private applySpotlight(elementId: string): void {
        const el = document.getElementById(elementId);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const pad = 6;
        this.spotlight.style.top = `${rect.top - pad}px`;
        this.spotlight.style.left = `${rect.left - pad}px`;
        this.spotlight.style.width = `${rect.width + pad * 2}px`;
        this.spotlight.style.height = `${rect.height + pad * 2}px`;
        this.spotlight.style.display = 'block';
    }

    private clearSpotlight(): void {
        this.spotlight.style.display = 'none';
    }

    private startCompletionCheck(check: () => boolean): void {
        this.completionInterval = window.setInterval(() => {
            if (check()) {
                this.nextBtn.disabled = false;
                this.nextBtn.title = '';
                this.stopCompletionCheck();
            }
        }, 200);
    }

    private stopCompletionCheck(): void {
        if (this.completionInterval !== null) {
            clearInterval(this.completionInterval);
            this.completionInterval = null;
        }
    }

    private goNext(): void {
        if (this.currentStep >= this.steps.length - 1) {
            this.stop();
            return;
        }
        this.currentStep++;
        this.showStep(this.currentStep);
    }

    private goBack(): void {
        if (this.currentStep <= 0) return;
        this.currentStep--;
        this.showStep(this.currentStep);
    }

    private promptExit(): void {
        this.cancelOverlay.classList.remove('hidden');
    }

    private confirmExit(): void {
        this.cancelOverlay.classList.add('hidden');
        this.stop();
    }

    private closeCancelModal(): void {
        this.cancelOverlay.classList.add('hidden');
    }
}
