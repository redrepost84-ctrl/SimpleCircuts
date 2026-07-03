import { GameEngine } from './core/GameEngine';
import { UIManager } from './ui/UIManager';

// Initialize the game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    if (!canvas) {
        console.error('Canvas element not found');
        return;
    }

    try {
        // Create game engine
        const gameEngine = new GameEngine(canvas);

        // Create UI manager
        const uiManager = new UIManager(gameEngine);

        // Expose for debugging
        (window as any).gameEngine = gameEngine;
        (window as any).uiManager = uiManager;

        console.log('SimpleCircuits initialized');
        console.log('Welcome to SimpleCircuits!');
        console.log('Hotkeys:');
        console.log('  1/P - Place tool');
        console.log('  2 - Delete tool');
        console.log('  3 - Wire tool');
        console.log('  4 - Pulse tool');
        console.log('  5 - Edit tool');
        console.log('  T - Toggle wire visibility');
        console.log('  B - Toggle binary signal display');
        console.log('Debug: gameEngine and uiManager exposed to window');
    } catch (error) {
        console.error('Failed to initialize:', error);
    }
});
