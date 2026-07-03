# SimpleCircuits

A web-based circuit simulator inspired by Roblox's Circuit Maker 2. Build complex circuits, logic gates, CPUs, and more in a minimalist 2D environment.

## Features

- **Logic Gates**: NOR, AND, OR, XOR, XNAND, XNOR
- **Input Devices**: Button, Generator, Timer, Toggle, Random
- **Output Devices**: LED, Sound
- **Advanced**: Antenna (wireless), Conductor (adjacency-based), Comments
- **20ms Tick Speed**: Like the original Circuit Maker 2
- **Signal Visualization**: Binary display mode and glow effects
- **Grid Snapping**: Precise block placement
- **Minimal UI**: Clean white canvas with black sidebars

## Installation

```bash
npm install
```

## Development

```bash
# Build the project
npm run build

# Watch mode (auto-rebuild on file changes)
npm run watch

# Start development server
npm run serve

# Build and serve in one command
npm start
```

Then open `http://localhost:8000` in your browser.

## Controls

### Hotkeys
- **1 / P** - Place tool
- **2** - Delete tool
- **3** - Wire tool
- **4** - Pulse tool
- **5** - Edit tool
- **T** - Toggle wire visibility
- **B** - Toggle binary signal display (0/1)

### Tools

1. **Place** - Click blocks from the left sidebar to select, then click on the canvas to place. Preview shows with grid snapping.
2. **Delete** - Hover blocks (red outline) and click to delete.
3. **Wire** - Click one block, then click another to connect them. Arrows show signal direction.
4. **Pulse** - Send a 1-tick signal to any block.
5. **Edit** - Click a block to open its properties panel.

### Mouse
- **Wheel** - Zoom in/out
- Drag to pan (when not using a tool)

## Block Reference

### Logic Gates
- **NOR** (Red) - Outputs 1 only if all inputs are 0
- **AND** (Light Blue) - Outputs 1 only if all inputs are 1
- **OR** (Grey) - Outputs 1 if any input is 1
- **XOR** (Purple) - Outputs 1 if inputs are different
- **XNAND** (Deep Dark Blue) - Outputs 0 only if all inputs are 1
- **XNOR** (Dark Magenta) - Outputs 1 if all inputs are equal

### Input/Trigger Blocks
- **Generator** (Yellow) - Continuously outputs 1
- **Button** (Orange) - Sends a 1-tick signal when activated
- **Timer** (Red) - Configurable delay before transmitting signal
- **Toggle** (Dark Grey) - Acts as a switch, toggles on/off
- **Random** (Brown) - 50/50 chance to output 1 or 0

### Output Blocks
- **LED** (Pitch Black) - Glows when signal is 1
- **Sound** (Cyan) - Plays a sound on signal 1

### Advanced Blocks
- **Antenna** (Caucasian) - Wireless communication on configurable channels (A-Z)
- **Conductor** (Cyan) - Activates all adjacent blocks when fired
- **Comment** (Dark Turquoise) - Non-functional annotation block

## Architecture

The project is built with a clean separation of concerns:

- `src/core/` - Core game logic (Block, Wire, SignalSystem, GameEngine, Renderer)
- `src/tools/` - Tool implementations (Place, Delete, Wire, Pulse, Edit)
- `src/ui/` - UI management (UIManager, sidebars, properties panel)
- `src/main.ts` - Entry point

### Key Systems

- **SignalSystem**: Manages signal propagation and logic gate computation
- **GameEngine**: Main game loop (20ms ticks) and tool management
- **Renderer**: Canvas rendering with grid snapping and previews
- **Tools**: Modular tool system for different interactions

## Design Decisions

- **TypeScript**: Full type safety for reliable circuit simulation
- **20ms Ticks**: Matches Circuit Maker 2's default speed
- **No Grid Visual**: Clean aesthetic with grid snapping for precision
- **Modular Tools**: Easy to add new tools or functionality
- **Signal-Based**: Simple 0/1 signal propagation model

## Future Enhancements

- Electron desktop app for large circuits
- More block types
- Save/load circuits
- Circuit library/components
- Performance optimizations for massive circuits
- Undo/redo system
- Multiplayer support

## License

MIT
