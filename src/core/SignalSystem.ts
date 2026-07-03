import { Block } from './Block';
import { Wire } from './Wire';

export class SignalSystem {
    private blocks: Map<string, Block> = new Map();
    private wires: Map<string, Wire> = new Map();
    private antennaChannels: Map<string, string[]> = new Map(); // channel -> [blockIds]
    private processingQueue: Set<string> = new Set();
    private tickCount: number = 0;

    addBlock(block: Block): void {
        this.blocks.set(block.id, block);
        
        // Track antenna channels
        if (block.type === 'antenna') {
            const channel = block.properties.channel || 'A';
            if (!this.antennaChannels.has(channel)) {
                this.antennaChannels.set(channel, []);
            }
            this.antennaChannels.get(channel)!.push(block.id);
        }
    }

    removeBlock(blockId: string): void {
        const block = this.blocks.get(blockId);
        if (block && block.type === 'antenna') {
            const channel = block.properties.channel || 'A';
            const antennas = this.antennaChannels.get(channel);
            if (antennas) {
                const idx = antennas.indexOf(blockId);
                if (idx !== -1) {
                    antennas.splice(idx, 1);
                }
            }
        }
        this.blocks.delete(blockId);
    }

    getBlock(blockId: string): Block | undefined {
        return this.blocks.get(blockId);
    }

    getAllBlocks(): Block[] {
        return Array.from(this.blocks.values());
    }

    addWire(wire: Wire): void {
        this.wires.set(wire.id, wire);
        
        const fromBlock = this.blocks.get(wire.fromBlockId);
        const toBlock = this.blocks.get(wire.toBlockId);

        if (fromBlock && toBlock) {
            if (!fromBlock.outputIds.includes(wire.toBlockId)) {
                fromBlock.outputIds.push(wire.toBlockId);
            }
            if (!toBlock.inputIds.includes(wire.fromBlockId)) {
                toBlock.inputIds.push(wire.fromBlockId);
            }
        }
    }

    removeWire(wireId: string): void {
        const wire = this.wires.get(wireId);
        if (wire) {
            const fromBlock = this.blocks.get(wire.fromBlockId);
            const toBlock = this.blocks.get(wire.toBlockId);

            if (fromBlock) {
                const idx = fromBlock.outputIds.indexOf(wire.toBlockId);
                if (idx !== -1) {
                    fromBlock.outputIds.splice(idx, 1);
                }
            }
            if (toBlock) {
                const idx = toBlock.inputIds.indexOf(wire.fromBlockId);
                if (idx !== -1) {
                    toBlock.inputIds.splice(idx, 1);
                }
            }
            this.wires.delete(wireId);
        }
    }

    getWire(wireId: string): Wire | undefined {
        return this.wires.get(wireId);
    }

    getAllWires(): Wire[] {
        return Array.from(this.wires.values());
    }

    /**
     * Find all wires connected between two blocks
     */
    getWiresBetween(fromBlockId: string, toBlockId: string): Wire[] {
        return Array.from(this.wires.values()).filter(
            w => w.fromBlockId === fromBlockId && w.toBlockId === toBlockId
        );
    }

    /**
     * Main tick - called every 20ms
     */
    tick(): void {
        this.tickCount++;
        this.processingQueue.clear();

        // Update all blocks' timer-based signals
        for (const block of this.blocks.values()) {
            block.updateTick();
        }

        // Evaluate all logic gates based on current inputs (self-evaluation)
        this.evaluateLogicGates();

        // Process all blocks with active signals
        for (const block of this.blocks.values()) {
            if (block.signal === 1) {
                this.processingQueue.add(block.id);
            }
        }

        // Process blocks in queue
        while (this.processingQueue.size > 0) {
            const blockId = this.processingQueue.values().next().value as string;
            this.processingQueue.delete(blockId);

            this.processBlock(blockId);
        }

        // Update timer and generator blocks
        this.updateSpecialBlocks();
    }

    /**
     * Process a block with an active signal
     */
    private processBlock(blockId: string): void {
        const block = this.blocks.get(blockId);
        if (!block || block.signal !== 1) return;

        // Send signal to connected blocks
        for (const outputBlockId of block.outputIds) {
            const outputBlock = this.blocks.get(outputBlockId);
            if (outputBlock) {
                this.propagateSignal(block, outputBlock);
            }
        }

        // Handle special behaviors
        switch (block.type) {
            case 'button':
            case 'random':
                // These expire after one tick
                block.setSignal(0);
                break;

            case 'antenna':
                // Broadcast to all antennas on same channel
                const channel = block.properties.channel || 'A';
                const antennas = this.antennaChannels.get(channel) || [];
                for (const antennaId of antennas) {
                    if (antennaId !== blockId) {
                        const antenna = this.blocks.get(antennaId);
                        if (antenna) {
                            antenna.setSignal(1, 1); // One-tick signal
                        }
                    }
                }
                break;

            case 'conductor':
                // Activate all adjacent blocks
                this.activateAdjacentBlocks(block);
                break;
        }
    }

    /**
     * Propagate signal from source to destination block
     */
    private propagateSignal(sourceBlock: Block, destBlock: Block): void {
        // Handle based on destination block type
        switch (destBlock.type) {
            case 'nor':
                this.processNOR(destBlock);
                break;

            case 'and':
                this.processAND(destBlock);
                break;

            case 'or':
                this.processOR(destBlock);
                break;

            case 'xor':
                this.processXOR(destBlock);
                break;

            case 'xnand':
                this.processXNAND(destBlock);
                break;

            case 'xnor':
                this.processXNOR(destBlock);
                break;

            case 'toggle':
                destBlock.setSignal(destBlock.signal === 0 ? 1 : 0);
                this.processingQueue.add(destBlock.id);
                break;

            case 'button':
                destBlock.setSignal(1, 1); // One-tick signal
                this.processingQueue.add(destBlock.id);
                break;

            case 'random':
                const prob = destBlock.properties.probability || 0.5;
                destBlock.setSignal(Math.random() < prob ? 1 : 0, 1);
                this.processingQueue.add(destBlock.id);
                break;

            case 'timer':
                if (sourceBlock.signal === 1) {
                    // Start or restart timer
                    const duration = destBlock.properties.duration || 1000;
                    const ticks = Math.ceil(duration / 20);
                    destBlock.setSignal(1, ticks);
                    this.processingQueue.add(destBlock.id);
                }
                break;

            case 'led':
                destBlock.setSignal(1);
                break;

            case 'sound':
                // Sound will be handled by UI
                destBlock.setSignal(1, 1);
                this.processingQueue.add(destBlock.id);
                break;

            case 'antenna':
                destBlock.setSignal(1, 1);
                this.processingQueue.add(destBlock.id);
                break;

            case 'conductor':
                destBlock.setSignal(1, 1);
                this.processingQueue.add(destBlock.id);
                break;

            case 'comment':
                // No-op
                break;

            default:
                // Other blocks just receive the signal
                destBlock.setSignal(1);
                this.processingQueue.add(destBlock.id);
        }
    }

    /**
     * Get all input signals for a logic gate
     */
    private getInputSignals(block: Block): number[] {
        const signals: number[] = [];
        for (const inputBlockId of block.inputIds) {
            const inputBlock = this.blocks.get(inputBlockId);
            if (inputBlock) {
                signals.push(inputBlock.signal);
            }
        }
        return signals;
    }

    /**
     * NOR: outputs 1 only if all inputs are 0
     */
    private processNOR(block: Block): void {
        const inputs = this.getInputSignals(block);
        // If no inputs, treat as "all inputs are 0" (vacuously true)
        const output = inputs.every(s => s === 0) ? 1 : 0;
        block.setSignal(output);
        this.processingQueue.add(block.id);
    }

    /**
     * AND: outputs 1 only if all inputs are 1
     */
    private processAND(block: Block): void {
        const inputs = this.getInputSignals(block);
        const output = inputs.length > 0 && inputs.every(s => s === 1) ? 1 : 0;
        block.setSignal(output);
        this.processingQueue.add(block.id);
    }

    /**
     * OR: outputs 1 if any input is 1
     */
    private processOR(block: Block): void {
        const inputs = this.getInputSignals(block);
        const output = inputs.some(s => s === 1) ? 1 : 0;
        block.setSignal(output);
        this.processingQueue.add(block.id);
    }

    /**
     * XOR: outputs 1 if inputs are different
     */
    private processXOR(block: Block): void {
        const inputs = this.getInputSignals(block);
        if (inputs.length !== 2) {
            block.setSignal(0);
            return;
        }
        const output = inputs[0] !== inputs[1] ? 1 : 0;
        block.setSignal(output);
        this.processingQueue.add(block.id);
    }

    /**
     * XNAND: outputs 0 only if all inputs are 1
     */
    private processXNAND(block: Block): void {
        const inputs = this.getInputSignals(block);
        const output = inputs.length > 0 && inputs.every(s => s === 1) ? 0 : 1;
        block.setSignal(output);
        this.processingQueue.add(block.id);
    }

    /**
     * XNOR: outputs 1 if all inputs are equal
     */
    private processXNOR(block: Block): void {
        const inputs = this.getInputSignals(block);
        if (inputs.length === 0) {
            block.setSignal(0);
            return;
        }
        const allEqual = inputs.every(s => s === inputs[0]);
        const output = allEqual ? 1 : 0;
        block.setSignal(output);
        this.processingQueue.add(block.id);
    }

    /**
     * Activate all blocks adjacent to the conductor
     */
    private activateAdjacentBlocks(conductor: Block): void {
        const bounds = conductor.getBounds();
        const adjacencyThreshold = 5;

        for (const block of this.blocks.values()) {
            if (block.id === conductor.id) continue;

            const blockBounds = block.getBounds();
            const isAdjacent =
                (Math.abs(bounds.x + bounds.width - blockBounds.x) <= adjacencyThreshold ||
                    Math.abs(blockBounds.x + blockBounds.width - bounds.x) <= adjacencyThreshold ||
                    Math.abs(bounds.y + bounds.height - blockBounds.y) <= adjacencyThreshold ||
                    Math.abs(blockBounds.y + blockBounds.height - bounds.y) <= adjacencyThreshold);

            if (isAdjacent) {
                block.setSignal(1, 1);
                this.processingQueue.add(block.id);
            }
        }
    }

    /**
     * Update generator and timer blocks
     */
    private updateSpecialBlocks(): void {
        for (const block of this.blocks.values()) {
            if (block.type === 'generator') {
                block.setSignal(1);
                this.processingQueue.add(block.id);
            }
        }
    }

    /**
     * Send manual pulse to a block
     */
    sendPulse(blockId: string): void {
        const block = this.blocks.get(blockId);
        if (block) {
            block.setSignal(1, 1); // One-tick pulse
            this.processingQueue.add(blockId);
        }
    }

    /**
     * Clear all signals
     */
    clear(): void {
        for (const block of this.blocks.values()) {
            block.setSignal(0);
        }
        this.processingQueue.clear();
    }

    getTickCount(): number {
        return this.tickCount;
    }

    private evaluateLogicGates(): void {
        for (const block of this.blocks.values()) {
            switch (block.type) {
                case 'nor':
                    this.processNOR(block);
                    break;
                case 'and':
                    this.processAND(block);
                    break;
                case 'or':
                    this.processOR(block);
                    break;
                case 'xor':
                    this.processXOR(block);
                    break;
                case 'xnand':
                    this.processXNAND(block);
                    break;
                case 'xnor':
                    this.processXNOR(block);
                    break;
            }
        }
    }
}
