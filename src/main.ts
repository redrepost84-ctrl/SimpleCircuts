import './core/BlockRegistry';
import { GameEngine } from './core/GameEngine';
import { UIManager } from './ui/UIManager';
import { MainMenu } from './ui/MainMenu';

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    const menuOverlay = document.getElementById('main-menu') as HTMLElement;

    if (!canvas || !menuOverlay) {
        console.error('Required elements not found');
        return;
    }

    try {
        const gameEngine = new GameEngine(canvas);
        const uiManager = new UIManager(gameEngine);

        const menu = new MainMenu(
            menuOverlay,
            () => { /* play — menu already hidden */ },
            () => { document.getElementById('contraptions-button')?.click(); },
            () => { (uiManager as any).tutorialManager?.start(); }
        );

        menu.setGameEngine(gameEngine);
        menu.startAutosave();

        // ── Pause menu wiring ────────────────────────────────────────────────

        const pauseBtn = document.getElementById('pause-button');
        pauseBtn?.addEventListener('click', () => {
            if (!menu.isVisible()) menu.togglePause();
        });

        // Resume
        document.getElementById('pause-resume')?.addEventListener('click', () => {
            menu.hidePause();
        });

        // Save — close pause then trigger save popover
        document.getElementById('pause-save')?.addEventListener('click', () => {
            menu.hidePause();
            document.getElementById('save-button')?.click();
        });

        // Contraptions
        document.getElementById('pause-contraptions')?.addEventListener('click', () => {
            menu.hidePause();
            document.getElementById('contraptions-button')?.click();
        });

        // Tutorial
        document.getElementById('pause-tutorial')?.addEventListener('click', () => {
            menu.hidePause();
            (uiManager as any).tutorialManager?.start();
        });

        // Documentation
        document.getElementById('pause-docs')?.addEventListener('click', () => {
            menu.hidePause();
            // Open docs via the help dropdown logic
            const docsOverlay = document.getElementById('docs-modal-overlay');
            docsOverlay?.classList.remove('hidden');
        });

        // Clear board
        document.getElementById('pause-clear')?.addEventListener('click', () => {
            menu.hidePause();
            document.getElementById('clear-board-button')?.click();
        });

        // Exit to menu
        document.getElementById('pause-exit-menu')?.addEventListener('click', () => {
            menu.hidePause();
            menu.show();
        });

        // Escape key — toggle pause (unless main menu is open or a modal is open)
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;

            // Don't intercept if main menu is visible
            if (menu.isVisible()) return;

            // Don't intercept if a modal overlay is open
            const openModal = document.querySelector(
                '.modal-overlay:not(.hidden), #docs-modal-overlay:not(.hidden)'
            );
            if (openModal) return;

            e.preventDefault();
            menu.togglePause();
        });

        // Expose for debugging
        (window as any).gameEngine = gameEngine;
        (window as any).uiManager = uiManager;
        (window as any).menu = menu;

    } catch (error) {
        console.error('Failed to initialize:', error);
    }
});
