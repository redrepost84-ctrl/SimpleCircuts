import { Block } from './Block';
import { Wire } from './Wire';
import { BlockType } from './BlockRegistry';

export type SoundTriggerCallback = (block: Block) => void;

export interface CircuitSaveData {
    blocks: ReturnType<Block['toJSON']>[];
    wires: ReturnType<Wire['toJSON']>[];
}

export class SignalSystem {
    private blocks: Map<string, Block> = new Map();
    private wires: Map<string, Wire> = new Map();
    private antennaChannels: Map<string, string[]> = new Map();
    private tickCount: number = 0;
    private onSoundTriggered: SoundTriggerCallback = () => {};

    // Toggle: remembers its latched state independently of inputs
    // key = blockId, value = current latched signal (0 or 1)
    private toggleState: Map<string, number> = new Map();
    // Toggle edge detection: last seen signal per input wire
    // key = "toggleId:sourceId"
    private toggleLastInput: Map<string, number> = new Map();

    // Timer delay jobs
    private timerJobs: Map<string, { outputIds: string[]; ticksRemaining: number }[]> = new Map();

    // Antenna channel state: which antennas are currently receiving a wireless signal
    private antennaReceiving: Set<string> = new Set();

    // Blocks that received a timer-fired pulse this tick — evaluateOutputs must not overwrite them
    private timerPulsedThisTick: Set<string> = new Set();

    // Battery state
    private batteryLife: Map<string, number> = new Map();
    private batteryActive: Map<string, boolean> = new Map();
    private batteryLastInput: Map<string, number> = new Map();
    private batteryLastDrainTick: Map<string, number> = new Map();

    // Counter state
    private counterValues: Map<string, number> = new Map();
    private counterLastInput: Map<string, number> = new Map();

    setOnSoundTriggered(cb: SoundTriggerCallback): void { this.onSoundTriggered = cb; }

    // ─── Block / Wire management ───────────────────────────────────────────────

    addBlock(block: Block): void {
        this.blocks.set(block.id, block);
        if (block.type === 'antenna') {
            const ch = block.properties.channel || 'A';
            if (!this.antennaChannels.has(ch)) this.antennaChannels.set(ch, []);
            this.antennaChannels.get(ch)!.push(block.id);
        }
        if (block.type === 'toggle') this.toggleState.set(block.id, 0);
        if (block.type === 'battery') {
            this.batteryLife.set(block.id, block.properties.maxBattery ?? 100);
            this.batteryActive.set(block.id, false);
        }
        if (block.type === 'counter') {
            this.counterValues.set(block.id, 0);
        }
    }

    removeBlock(blockId: string): void {
        const block = this.blocks.get(blockId);
        if (block?.type === 'antenna') {
            const ch = block.properties.channel || 'A';
            const arr = this.antennaChannels.get(ch);
            if (arr) { const i = arr.indexOf(blockId); if (i !== -1) arr.splice(i, 1); }
        }
        this.blocks.delete(blockId);
        this.timerJobs.delete(blockId);
        this.toggleState.delete(blockId);
        this.antennaReceiving.delete(blockId);
        
        this.batteryLife.delete(blockId);
        this.batteryActive.delete(blockId);
        this.batteryLastInput.delete(blockId);
        this.batteryLastDrainTick.delete(blockId);
        
        this.counterValues.delete(blockId);
        this.counterLastInput.delete(blockId);

        for (const key of [...this.toggleLastInput.keys()]) {
            if (key.startsWith(blockId + ':') || key.endsWith(':' + blockId))
                this.toggleLastInput.delete(key);
        }
    }

    getBlock(id: string): Block | undefined { return this.blocks.get(id); }
    getAllBlocks(): Block[] { return Array.from(this.blocks.values()); }

    getBlockAt(wx: number, wy: number): Block | undefined {
        for (const b of this.blocks.values()) {
            const r = b.getBounds();
            if (wx >= r.x && wx <= r.x + r.width && wy >= r.y && wy <= r.y + r.height) return b;
        }
    }

    addWire(wire: Wire): void {
        this.wires.set(wire.id, wire);
        const from = this.blocks.get(wire.fromBlockId);
        const to   = this.blocks.get(wire.toBlockId);
        if (from && !from.outputIds.includes(wire.toBlockId)) from.outputIds.push(wire.toBlockId);
        if (to   && !to.inputIds.includes(wire.fromBlockId))  to.inputIds.push(wire.fromBlockId);
    }

    removeWire(wireId: string): void {
        const wire = this.wires.get(wireId);
        if (!wire) return;
        const from = this.blocks.get(wire.fromBlockId);
        const to   = this.blocks.get(wire.toBlockId);
        if (from) { const i = from.outputIds.indexOf(wire.toBlockId); if (i !== -1) from.outputIds.splice(i, 1); }
        if (to)   { const i = to.inputIds.indexOf(wire.fromBlockId);  if (i !== -1) to.inputIds.splice(i, 1); }
        this.wires.delete(wireId);
    }

    getWire(id: string): Wire | undefined { return this.wires.get(id); }
    getAllWires(): Wire[] { return Array.from(this.wires.values()); }
    getWiresBetween(a: string, b: string): Wire[] {
        return Array.from(this.wires.values()).filter(w => w.fromBlockId === a && w.toBlockId === b);
    }

    // ─── Main tick ────────────────────────────────────────────────────────────

    tick(): void {
        this.tickCount++;
        this.timerPulsedThisTick.clear();

        // 1. Decay one-shot duration signals (button, random, antenna rx, etc.)
        for (const block of this.blocks.values()) block.updateTick();

        // 2. Generators are always on
        for (const block of this.blocks.values()) {
            if (block.type === 'generator') block.signal = 1;
        }

        // 3. Handle toggle edge-detection against all their input sources
        this.evaluateToggles();

        // 4. Evaluate all combinational logic gates atomically (double-buffered)
        this.evaluateLogicGates();

        // 5. Evaluate Random blocks (probability roll)
        this.evaluateRandom();

        // 5b. Evaluate Battery and Counter blocks
        this.evaluateBatteries();
        this.evaluateCounters();

        // 6. Evaluate outputs (LED, sound, antenna, conductor) from inputs
        this.evaluateOutputs();

        // 7. Tick timer delay jobs
        this.tickTimerJobs();

        // 8. Handle one-shot side effects for active source blocks
        this.processSideEffects();
    }

    // ─── Random evaluation ────────────────────────────────────────────────────
    
    private evaluateRandom(): void {
        for (const block of this.blocks.values()) {
            if (block.type !== 'random') continue;

            const inputsActive = this.inputs(block).some(s => s === 1);
            if (inputsActive) {
                const chance = block.properties.probability ?? 0.5;
                if (Math.random() < chance) {
                    block.setSignal(1, 1); // one tick ON
                } else {
                    block.setSignal(0);
                }
            } else {
                block.setSignal(0);
            }
        }
    }

    // ─── Battery evaluation ───────────────────────────────────────────────────

    private evaluateBatteries(): void {
        for (const block of this.blocks.values()) {
            if (block.type !== 'battery') continue;

            const maxBattery = block.properties.maxBattery ?? 100;
            if (!this.batteryLife.has(block.id)) {
                this.batteryLife.set(block.id, maxBattery);
                this.batteryActive.set(block.id, false);
            }

            let life = this.batteryLife.get(block.id)!;
            let active = this.batteryActive.get(block.id) || false;

            const inSig = this.inputs(block).some(s => s === 1) ? 1 : 0;
            const lastIn = this.batteryLastInput.get(block.id) || 0;

            // Toggle on rising edge
            if (inSig === 1 && lastIn === 0 && life > 0) {
                active = !active;
                this.batteryActive.set(block.id, active);
                if (active) {
                    this.batteryLastDrainTick.set(block.id, this.tickCount);
                }
            }
            this.batteryLastInput.set(block.id, inSig);

            if (active && life > 0) {
                const drainInterval = block.properties.drainInterval ?? 1.0;
                const drainTicks = Math.round(drainInterval * (1000 / 20)); // ticks per 1%
                const lastDrain = this.batteryLastDrainTick.get(block.id) || this.tickCount;

                if (this.tickCount - lastDrain >= drainTicks) {
                    life--;
                    this.batteryLife.set(block.id, life);
                    this.batteryLastDrainTick.set(block.id, this.tickCount);
                    if (life <= 0) {
                        active = false;
                        this.batteryActive.set(block.id, false);
                    }
                }
            }

            block.setSignal(active && life > 0 ? 1 : 0);
        }
    }

    // ─── Counter evaluation ───────────────────────────────────────────────────

    private evaluateCounters(): void {
        for (const block of this.blocks.values()) {
            if (block.type !== 'counter') continue;

            const threshold = block.properties.threshold ?? 5;
            if (!this.counterValues.has(block.id)) {
                this.counterValues.set(block.id, 0);
            }

            let val = this.counterValues.get(block.id)!;
            const inSig = this.inputs(block).some(s => s === 1) ? 1 : 0;
            const lastIn = this.counterLastInput.get(block.id) || 0;

            // Increment on rising edge
            if (inSig === 1 && lastIn === 0) {
                val++;
                this.counterValues.set(block.id, val);
            }
            this.counterLastInput.set(block.id, inSig);

            if (val >= threshold) {
                // Emit pulse, reset to 0
                block.setSignal(1, 1);
                this.counterValues.set(block.id, 0);
            } else if (block.signal === 1) {
                // It's pulsing this tick, leave it so updateTick() decays it next tick
            } else {
                block.setSignal(0);
            }
        }
    }

    // ─── Toggle evaluation ────────────────────────────────────────────────────

    private evaluateToggles(): void {
        for (const block of this.blocks.values()) {
            if (block.type !== 'toggle') continue;
            for (const srcId of block.inputIds) {
                const src = this.blocks.get(srcId);
                if (!src) continue;
                const key = block.id + ':' + srcId;
                const prev = this.toggleLastInput.get(key) ?? 0;
                // Rising edge → flip latched state
                if (src.signal === 1 && prev === 0) {
                    const next = (this.toggleState.get(block.id) ?? 0) === 0 ? 1 : 0;
                    this.toggleState.set(block.id, next);
                }
                this.toggleLastInput.set(key, src.signal);
            }
            // Apply latched state to the block
            block.signal = this.toggleState.get(block.id) ?? 0;
        }
    }

    // ─── Combinational gates ──────────────────────────────────────────────────

    private evaluateLogicGates(): void {
        const nextSignals = new Map<string, number>();

        // Phase 1: Read snapshot states to avoid layout order dependencies
        for (const block of this.blocks.values()) {
            switch (block.type) {
                case 'nor':  nextSignals.set(block.id, this.calcNOR(block));  break;
                case 'and':  nextSignals.set(block.id, this.calcAND(block));  break;
                case 'or':   nextSignals.set(block.id, this.calcOR(block));   break;
                case 'xor':  nextSignals.set(block.id, this.calcXOR(block));  break;
                case 'nand': nextSignals.set(block.id, this.calcNAND(block)); break;
                case 'xnor': nextSignals.set(block.id, this.calcXNOR(block)); break;
            }
        }

        // Phase 2: Simultaneously apply calculated signals
        for (const [id, signal] of nextSignals.entries()) {
            const block = this.blocks.get(id);
            if (block) block.signal = signal;
        }
    }

    private inputs(block: Block): number[] {
        return block.inputIds.map(id => this.blocks.get(id)?.signal ?? 0);
    }

    /** NOR: all inputs 0 → 1 */
    private calcNOR(b: Block): number {
        const ins = this.inputs(b);
        return ins.every(s => s === 0) ? 1 : 0;
    }
    /** AND: all inputs 1 (and ≥1 input) → 1 */
    private calcAND(b: Block): number {
        const ins = this.inputs(b);
        return ins.length > 0 && ins.every(s => s === 1) ? 1 : 0;
    }
    /** OR: any input 1 → 1 */
    private calcOR(b: Block): number {
        return this.inputs(b).some(s => s === 1) ? 1 : 0;
    }
    /** XOR: odd number of inputs are 1 → 1 */
    private calcXOR(b: Block): number {
        return this.inputs(b).filter(s => s === 1).length % 2 === 1 ? 1 : 0;
    }
    /** NAND: NOT AND — false only when all inputs 1 */
    private calcNAND(b: Block): number {
        const ins = this.inputs(b);
        return ins.length > 0 && ins.every(s => s === 1) ? 0 : 1;
    }
    /** XNOR: NOT XOR — even number of inputs are 1 → 1 */
    private calcXNOR(b: Block): number {
        return this.inputs(b).filter(s => s === 1).length % 2 === 0 ? 1 : 0;
    }

    // ─── Output evaluation ────────────────────────────────────────────────────

    private evaluateOutputs(): void {
        for (const block of this.blocks.values()) {
            // Don't override a timer-fired pulse this tick
            if (this.timerPulsedThisTick.has(block.id)) continue;

            switch (block.type) {
                case 'led': {
                    const on = this.inputs(block).some(s => s === 1) ? 1 : 0;
                    block.signal = on;
                    break;
                }

                case 'sound': {
                    const wasOn = block.signal === 1;
                    const on = this.inputs(block).some(s => s === 1) ? 1 : 0;
                    block.signal = on;
                    if (on === 1 && !wasOn) this.onSoundTriggered(block);
                    break;
                }

                case 'antenna': {
                    const wiredOn = this.inputs(block).some(s => s === 1);
                    const wirelessOn = this.antennaReceiving.has(block.id);

                    if (wiredOn || wirelessOn) {
                        block.signal = 1;
                    } else {
                        block.signal = 0; 
                    }
                    break;
                }

                case 'conductor': {
                    const on = this.inputs(block).some(s => s === 1) ? 1 : 0;
                    block.signal = on;
                    break;
                }
            }
        }
    }

    // ─── Timer jobs ───────────────────────────────────────────────────────────

    private tickTimerJobs(): void {
        for (const block of this.blocks.values()) {
            if (block.type !== 'timer') continue;
            const key = 'timer:' + block.id;
            const prevInput = this.toggleLastInput.get(key) ?? 0;
            const curInput = this.inputs(block).some(s => s === 1) ? 1 : 0;
            if (curInput === 1 && prevInput === 0) {
                const ms = block.properties.duration ?? 1000;
                const ticks = Math.max(1, Math.round(ms / 20));
                const jobs = this.timerJobs.get(block.id) || [];
                jobs.push({ outputIds: [...block.outputIds], ticksRemaining: ticks });
                this.timerJobs.set(block.id, jobs);
            }
            this.toggleLastInput.set(key, curInput);
        }

        for (const [timerId, jobs] of this.timerJobs.entries()) {
            const remaining: typeof jobs = [];
            for (const job of jobs) {
                job.ticksRemaining--;
                if (job.ticksRemaining <= 0) {
                    for (const outputId of job.outputIds) {
                        const dest = this.blocks.get(outputId);
                        if (!dest) continue;
                        dest.setSignal(1, 1);
                        this.timerPulsedThisTick.add(outputId);
                        if (dest.type === 'sound') this.onSoundTriggered(dest);
                    }
                } else {
                    remaining.push(job);
                }
            }
            if (remaining.length === 0) this.timerJobs.delete(timerId);
            else this.timerJobs.set(timerId, remaining);
        }
    }

    // ─── One-shot side effects ────────────────────────────────────────────────

    private processSideEffects(): void {
        this.antennaReceiving.clear();

        for (const block of this.blocks.values()) {
            if (block.signal !== 1) continue;

            switch (block.type) {
                case 'button':
                case 'random':
                    block.setSignal(0);
                    break;

                case 'antenna': {
                    const isWiredInputOn = this.inputs(block).some(s => s === 1);

                    if (isWiredInputOn) {
                        const ch = block.properties.channel || 'A';
                        for (const id of this.antennaChannels.get(ch) || []) {
							if (id !== block.id) this.antennaReceiving.add(id);
                        }
                    }
                    break;
                }

                case 'conductor': {
                    // Activate adjacencies cleanly so they process properly on next tick cycle
                    this.activateAdjacentBlocks(block);
                    break;
                }
            }
        }
    }

    private activateAdjacentBlocks(conductor: Block): void {
        const b = conductor.getBounds();
        const t = 5;
        for (const block of this.blocks.values()) {
            if (block.id === conductor.id) continue;
            const bb = block.getBounds();
            if (
                Math.abs(b.x + b.width  - bb.x)  <= t ||
                Math.abs(bb.x + bb.width  - b.x) <= t ||
                Math.abs(b.y + b.height - bb.y)  <= t ||
                Math.abs(bb.y + bb.height - b.y) <= t
            ) {
                // Give it an extra tick padding duration (2 ticks) so it survives
                // the updateTick() decay phase at the start of the next cycle, 
                // allowing logic gates to cleanly evaluate its state.
                block.setSignal(1, 2);
            }
        }
    }

    // ─── Manual pulse (pulse tool) ────────────────────────────────────────────

    sendPulse(blockId: string): void {
        const block = this.blocks.get(blockId);
        if (!block) return;
        if (block.type === 'toggle') {
            const next = (this.toggleState.get(blockId) ?? 0) === 0 ? 1 : 0;
            this.toggleState.set(blockId, next);
            block.signal = next;
        } else {
            block.setSignal(1, 1);
        }
    }

    // ─── Utility ──────────────────────────────────────────────────────────────

    clear(): void {
        for (const block of this.blocks.values()) block.setSignal(0);
        this.timerJobs.clear();
        this.antennaReceiving.clear();
        this.timerPulsedThisTick.clear();
        for (const id of this.toggleState.keys()) this.toggleState.set(id, 0);
    }

    getTickCount(): number { return this.tickCount; }

    exportCircuit(): CircuitSaveData {
        return {
            blocks: this.getAllBlocks().map(b => b.toJSON()),
            wires:  this.getAllWires().map(w => w.toJSON())
        };
    }

    importCircuit(data: CircuitSaveData): void {
        this.clearBoard();
        for (const bd of data.blocks) {
            const type = (bd.type === 'xnand' ? 'nand' : bd.type) as BlockType;
            this.addBlock(Block.fromSnapshot({ ...bd, type }));
        }
        for (const wd of data.wires) {
            if (!this.blocks.has(wd.fromBlockId) || !this.blocks.has(wd.toBlockId)) continue;
            this.addWire(Wire.fromSnapshot(wd));
        }
    }

    clearBoard(): void {
        this.blocks.clear();
        this.wires.clear();
        this.antennaChannels.clear();
        this.timerJobs.clear();
        this.toggleState.clear();
        this.toggleLastInput.clear();
        this.antennaReceiving.clear();
        this.timerPulsedThisTick.clear();
        this.tickCount = 0;
    }

    getBlockCountByType(type: BlockType): number {
        let c = 0; for (const b of this.blocks.values()) if (b.type === type) c++; return c;
    }
    getBlockCountBySignal(type: BlockType, signal: number): number {
        let c = 0; for (const b of this.blocks.values()) if (b.type === type && b.signal === signal) c++; return c;
    }
    getWireCount(): number { return this.wires.size; }
    getBlockConnectionCount(blockId: string): number {
        let c = 0;
        for (const w of this.wires.values()) if (w.fromBlockId === blockId || w.toBlockId === blockId) c++;
        return c;
    }

    getTimerCountdown(blockId: string): number | null {
        const jobs = this.timerJobs.get(blockId);
        if (!jobs || jobs.length === 0) return null;
        const maxTicks = Math.max(...jobs.map(j => j.ticksRemaining));
        return maxTicks * 0.02; 
    }

    getBatteryLife(blockId: string): number | null {
        return this.batteryLife.get(blockId) ?? null;
    }

    getCounterValue(blockId: string): number | null {
        return this.counterValues.get(blockId) ?? null;
    }
}