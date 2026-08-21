/**
 * _ds/interactive.js — High-Performance Live Neural Dish Simulator & Interactive Pipeline Flow Tree
 */

(function () {
  'use strict';

  /* ==========================================================================
     1. Live Interactive Spiking Neural Network (LIF Dish Simulation)
     ========================================================================== */
  class BioDishSimulation {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');

      // Configuration parameters
      this.nNeurons = 160;
      this.nInputs = 16;
      this.nOutputs = 4;
      this.topology = 'spatial'; // 'random' | 'spatial'
      this.spatialSigma = 0.18;
      this.targetDensity = 0.15;
      this.dt = 1.0;
      this.tauM = 20.0;
      this.vRest = -65.0;
      this.vReset = -75.0;
      this.vThresh = -50.0;
      this.noiseSigma = 3.5;
      this.pspAmp = 4.0;
      this.eta = 0.01;
      this.modulator = 0.0;
      this.threeFactorActive = true;

      // State arrays
      this.v = new Float32Array(this.nNeurons);
      this.refractory = new Float32Array(this.nNeurons);
      this.sign = new Float32Array(this.nNeurons); // +1.0 or -1.0
      this.posX = new Float32Array(this.nNeurons);
      this.posY = new Float32Array(this.nNeurons);
      this.mask = []; // [post][pre] boolean
      this.W = [];    // [post][pre] float
      this.eligibility = []; // [post][pre] float
      this.lastSpike = new Float32Array(this.nNeurons);
      this.spikedThisStep = new Uint8Array(this.nNeurons);

      // Electrode groupings
      this.inputA = [];
      this.inputB = [];
      this.outputA = [];
      this.outputB = [];

      // Telemetry
      this.tMs = 0;
      this.spikesA = 0;
      this.spikesB = 0;
      this.totalSpikes = 0;
      this.recentPulses = []; // Visual particle pulses traveling on synapses

      this.running = true;
      this.speed = 1;
      this.isMouseDown = false;
      this.mousePos = { x: 0, y: 0 };

      this.initDish();
      this.setupInteraction();
      this.resizeCanvas();
      window.addEventListener('resize', () => this.resizeCanvas());

      // Start animation loop
      this.lastFrameTime = performance.now();
      requestAnimationFrame(this.renderLoop.bind(this));
    }

    resizeCanvas() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = rect.width * dpr;
      this.canvas.height = rect.height * dpr;
      this.ctx.scale(dpr, dpr);
      this.width = rect.width;
      this.height = rect.height;
    }

    initDish() {
      const n = this.nNeurons;
      this.v.fill(this.vRest);
      this.refractory.fill(0);
      this.lastSpike.fill(-1e9);

      // 80% Excitatory, 20% Inhibitory (Dale's Principle)
      for (let i = 0; i < n; i++) {
        this.sign[i] = Math.random() < 0.8 ? 1.0 : -1.0;
        if (this.topology === 'spatial') {
          this.posX[i] = Math.random();
          this.posY[i] = Math.random();
        } else {
          this.posX[i] = Math.random();
          this.posY[i] = Math.random();
        }
      }

      // Initialize Matrices
      this.mask = Array.from({ length: n }, () => new Uint8Array(n));
      this.W = Array.from({ length: n }, () => new Float32Array(n));
      this.eligibility = Array.from({ length: n }, () => new Float32Array(n));

      // Build Topology
      if (this.topology === 'spatial') {
        const sigma = this.spatialSigma;
        const kernel = [];
        let totalKernel = 0;
        for (let i = 0; i < n; i++) {
          kernel[i] = new Float32Array(n);
          for (let j = 0; j < n; j++) {
            if (i === j) continue;
            let dx = Math.abs(this.posX[i] - this.posX[j]);
            dx = Math.min(dx, 1.0 - dx);
            let dy = Math.abs(this.posY[i] - this.posY[j]);
            dy = Math.min(dy, 1.0 - dy);
            const dist = Math.sqrt(dx * dx + dy * dy);
            const k = Math.exp(-((dist / sigma) ** 2));
            kernel[i][j] = k;
            totalKernel += k;
          }
        }
        // Calibrate c for 15% density
        const targetEdges = n * (n - 1) * this.targetDensity;
        const c = Math.min(1.0, targetEdges / Math.max(1e-5, totalKernel));

        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            if (i === j) continue;
            const prob = Math.min(1.0, c * kernel[i][j]);
            if (Math.random() < prob) {
              this.mask[i][j] = 1;
              this.W[i][j] = (Math.random() * 0.4 + 0.1) * this.sign[j];
            }
          }
        }

        // Topographic Electrode Clustering
        // Input A in top-left (0.25, 0.25), Input B in bottom-right (0.75, 0.75)
        const distToA = Array.from({ length: n }, (_, i) => ({
          i, d: Math.hypot(this.posX[i] - 0.25, this.posY[i] - 0.25)
        })).sort((a, b) => a.d - b.d);

        const distToB = Array.from({ length: n }, (_, i) => ({
          i, d: Math.hypot(this.posX[i] - 0.75, this.posY[i] - 0.75)
        })).sort((a, b) => a.d - b.d);

        this.inputA = distToA.slice(0, 8).map(x => x.i);
        this.inputB = distToB.slice(0, 8).map(x => x.i);

        // Output A near (0.35, 0.35), Output B near (0.65, 0.65)
        const outDistA = Array.from({ length: n }, (_, i) => ({
          i, d: Math.hypot(this.posX[i] - 0.35, this.posY[i] - 0.35)
        })).filter(x => !this.inputA.includes(x.i) && !this.inputB.includes(x.i)).sort((a, b) => a.d - b.d);

        const outDistB = Array.from({ length: n }, (_, i) => ({
          i, d: Math.hypot(this.posX[i] - 0.65, this.posY[i] - 0.65)
        })).filter(x => !this.inputA.includes(x.i) && !this.inputB.includes(x.i) && !outDistA.slice(0, 2).some(o => o.i === x.i)).sort((a, b) => a.d - b.d);

        this.outputA = outDistA.slice(0, 2).map(x => x.i);
        this.outputB = outDistB.slice(0, 2).map(x => x.i);

      } else {
        // Uniform Random 15% Topology (Protocol 001)
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            if (i === j) continue;
            if (Math.random() < 0.15) {
              this.mask[i][j] = 1;
              this.W[i][j] = (Math.random() * 0.4 + 0.1) * this.sign[j];
            }
          }
        }
        const perm = Array.from({ length: n }, (_, i) => i).sort(() => Math.random() - 0.5);
        this.inputA = perm.slice(0, 8);
        this.inputB = perm.slice(8, 16);
        this.outputA = perm.slice(16, 18);
        this.outputB = perm.slice(18, 20);
      }
    }

    step(extCurrents = new Float32Array(this.nNeurons)) {
      const n = this.nNeurons;
      this.tMs += this.dt;
      this.spikedThisStep.fill(0);

      // 1. Membrane voltage leak & integration
      for (let i = 0; i < n; i++) {
        if (this.tMs < this.refractory[i]) {
          this.v[i] = this.vReset;
          continue;
        }
        const noise = (Math.random() - 0.5) * 2.0 * this.noiseSigma;
        const dv = (-(this.v[i] - this.vRest) + extCurrents[i] + noise) * (this.dt / this.tauM);
        this.v[i] += dv;

        if (this.v[i] >= this.vThresh) {
          this.v[i] = this.vReset;
          this.refractory[i] = this.tMs + 2.0; // 2ms refractory
          this.lastSpike[i] = this.tMs;
          this.spikedThisStep[i] = 1;
          this.totalSpikes++;

          if (this.outputA.includes(i)) this.spikesA++;
          if (this.outputB.includes(i)) this.spikesB++;
        }
      }

      // 2. Synaptic transmission & action potential pulse generation
      for (let pre = 0; pre < n; pre++) {
        if (this.spikedThisStep[pre]) {
          for (let post = 0; post < n; post++) {
            if (this.mask[post][pre]) {
              const weight = this.W[post][pre];
              this.v[post] += weight * this.pspAmp;

              // Accumulate 3-factor STDP eligibility
              const dtTrace = this.tMs - this.lastSpike[post];
              if (dtTrace > 0 && dtTrace < 25.0) {
                const ltd = 0.05 * Math.exp(-dtTrace / 20.0);
                this.eligibility[post][pre] -= ltd;
              } else if (dtTrace < 0 && dtTrace > -25.0) {
                const ltp = 0.05 * Math.exp(dtTrace / 20.0);
                this.eligibility[post][pre] += ltp;
              }

              // Visual pulse along axon
              if (this.recentPulses.length < 120 && Math.random() < 0.6) {
                this.recentPulses.push({
                  pre, post,
                  progress: 0.0,
                  speed: 0.08 + Math.random() * 0.04,
                  color: this.sign[pre] > 0 ? '#4B8F6F' : '#E85D1F'
                });
              }
            }
          }
        }
      }

      // 3. Eligibility trace decay
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (this.mask[i][j]) {
            this.eligibility[i][j] *= 0.98;
          }
        }
      }

      // 4. Neuromodulated 3-factor weight update
      if (Math.abs(this.modulator) > 1e-4) {
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            if (this.mask[i][j]) {
              const dw = this.eta * this.modulator * this.eligibility[i][j] * this.sign[j];
              this.W[i][j] = Math.max(-1.5, Math.min(1.5, this.W[i][j] + dw));
            }
          }
        }
      }
    }

    setupInteraction() {
      const getPos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: (e.clientX - rect.left) / rect.width,
          y: (e.clientY - rect.top) / rect.height
        };
      };

      this.canvas.addEventListener('mousedown', (e) => {
        this.isMouseDown = true;
        this.mousePos = getPos(e);
      });
      window.addEventListener('mouseup', () => { this.isMouseDown = false; });
      this.canvas.addEventListener('mousemove', (e) => {
        if (this.isMouseDown) {
          this.mousePos = getPos(e);
        }
      });
      this.canvas.addEventListener('touchstart', (e) => {
        this.isMouseDown = true;
        const touch = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        this.mousePos = {
          x: (touch.clientX - rect.left) / rect.width,
          y: (touch.clientY - rect.top) / rect.height
        };
      }, { passive: true });
      window.addEventListener('touchend', () => { this.isMouseDown = false; });
    }

    injectStimulus(type) {
      const currents = new Float32Array(this.nNeurons);
      if (type === 'A') {
        this.inputA.forEach(idx => { currents[idx] = 35.0; });
      } else if (type === 'B') {
        this.inputB.forEach(idx => { currents[idx] = 35.0; });
      } else if (type === 'reward') {
        // 40Hz Gamma Rhythmic Pulse across both input banks
        this.inputA.concat(this.inputB).forEach(idx => { currents[idx] = 28.0; });
        this.modulator = +1.0;
        setTimeout(() => { this.modulator = 0.0; }, 250);
      } else if (type === 'punish') {
        // Poisson Chaos Noise
        for (let i = 0; i < this.nNeurons; i++) {
          if (Math.random() < 0.4) currents[i] = 40.0;
        }
        this.modulator = -1.0;
        setTimeout(() => { this.modulator = 0.0; }, 250);
      }
      return currents;
    }

    renderLoop() {
      if (this.running) {
        let ext = new Float32Array(this.nNeurons);
        // Direct mouse current injection
        if (this.isMouseDown) {
          for (let i = 0; i < this.nNeurons; i++) {
            const dist = Math.hypot(this.posX[i] - this.mousePos.x, this.posY[i] - this.mousePos.y);
            if (dist < 0.15) {
              ext[i] += (1.0 - dist / 0.15) * 45.0;
            }
          }
        }
        for (let s = 0; s < this.speed; s++) {
          this.step(ext);
        }
      }

      this.draw();
      this.updateTelemetry();
      requestAnimationFrame(this.renderLoop.bind(this));
    }

    draw() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      ctx.clearRect(0, 0, w, h);

      // Draw Synapses (Faint background mesh)
      ctx.lineWidth = 0.6;
      for (let i = 0; i < this.nNeurons; i++) {
        for (let j = 0; j < this.nNeurons; j++) {
          if (this.mask[i][j]) {
            const weight = this.W[i][j];
            ctx.strokeStyle = weight > 0 ? 'rgba(75, 143, 111, 0.12)' : 'rgba(232, 93, 31, 0.12)';
            ctx.beginPath();
            ctx.moveTo(this.posX[j] * w, this.posY[j] * h);
            ctx.lineTo(this.posX[i] * w, this.posY[i] * h);
            ctx.stroke();
          }
        }
      }

      // Draw Action Potential Pulses
      for (let p = this.recentPulses.length - 1; p >= 0; p--) {
        const pulse = this.recentPulses[p];
        pulse.progress += pulse.speed;
        if (pulse.progress >= 1.0) {
          this.recentPulses.splice(p, 1);
          continue;
        }
        const preX = this.posX[pulse.pre] * w;
        const preY = this.posY[pulse.pre] * h;
        const postX = this.posX[pulse.post] * w;
        const postY = this.posY[pulse.post] * h;
        const curX = preX + (postX - preX) * pulse.progress;
        const curY = preY + (postY - preY) * pulse.progress;

        ctx.fillStyle = pulse.color;
        ctx.shadowColor = pulse.color;
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(curX, curY, 2.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Draw Neurons
      for (let i = 0; i < this.nNeurons; i++) {
        const nx = this.posX[i] * w;
        const ny = this.posY[i] * h;
        const isSpiking = this.spikedThisStep[i];
        const normV = Math.max(0, Math.min(1, (this.v[i] - this.vRest) / (this.vThresh - this.vRest)));

        // Outer glow
        if (isSpiking) {
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = '#8FDCDC';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(nx, ny, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          // Color by polarization & sign
          if (this.sign[i] > 0) {
            ctx.fillStyle = `rgba(75, 143, 111, ${0.4 + normV * 0.6})`;
          } else {
            ctx.fillStyle = `rgba(232, 93, 31, ${0.4 + normV * 0.6})`;
          }
          ctx.beginPath();
          ctx.arc(nx, ny, 3.5 + normV * 2.0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Highlight Input Electrodes
        if (this.inputA.includes(i)) {
          ctx.strokeStyle = '#2F6F70';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(nx - 6, ny - 6, 12, 12);
        } else if (this.inputB.includes(i)) {
          ctx.strokeStyle = '#E85D1F';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(nx - 6, ny - 6, 12, 12);
        }

        // Highlight Output Electrodes
        if (this.outputA.includes(i)) {
          ctx.strokeStyle = '#8FDCDC';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(nx, ny, 9.0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (this.outputB.includes(i)) {
          ctx.strokeStyle = '#FF9C68';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(nx, ny, 9.0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    updateTelemetry() {
      const elSpikesA = document.getElementById('bio-tel-spikes-a');
      const elSpikesB = document.getElementById('bio-tel-spikes-b');
      const elDelta = document.getElementById('bio-tel-delta');
      const elTotal = document.getElementById('bio-tel-total');

      if (elSpikesA) elSpikesA.textContent = this.spikesA;
      if (elSpikesB) elSpikesB.textContent = this.spikesB;
      if (elTotal) elTotal.textContent = this.totalSpikes;

      if (elDelta) {
        const total = this.spikesA + this.spikesB;
        const delta = total > 0 ? (this.spikesA - this.spikesB) / total : 0.0;
        elDelta.textContent = (delta >= 0 ? '+' : '') + delta.toFixed(4);
        elDelta.style.color = delta > 0.02 ? '#4B8F6F' : (delta < -0.02 ? '#E85D1F' : 'inherit');
      }
    }
  }

  /* ==========================================================================
     2. Interactive Architecture Flow Tree
     ========================================================================== */
  const nodeDetails = {
    'router': {
      title: 'Deterministic Keyword Router',
      badge: 'SILICON / WETWARE DISPATCH',
      summary: 'Deterministic keyword-driven classifier. Small-data pattern recognition and closed-loop control route to wetware; language and reasoning fallback to silicon.',
      code: `def route(task: str) -> BackendTarget:
    tokens = set(task.lower().split())
    if tokens & {'pong', 'control', 'pattern', 'stimulus'}:
        return BackendTarget.WETWARE_DISH
    return BackendTarget.SILICON_LLM`
    },
    'harness': {
      title: 'Closed-Loop Harness (cl-sdk Shape)',
      badge: 'UNIFIED CALLER SURFACE',
      summary: 'Presents a unified closed-loop stimulate(), read(), infer() surface shaped identically to Cortical Labs cl-sdk.',
      code: `harness = Harness(dish)
harness.stimulate(currents, duration_ms=40.0)
spike_counts = harness.read()
predicted_class = harness.infer(pattern_vector)`
    },
    'shim': {
      title: 'CorticalShim (Swap-Point)',
      badge: 'HARDWARE ABSTRACTION PROTOCOL',
      summary: 'The single swap-point. Swaps between local simulated LIF, FinalSpark Cloud Organoid, or physical Cortical Labs CL1 without touching call sites.',
      code: `class CorticalShim(WetwareBackend):
    def stimulate(self, currents: np.ndarray, duration_ms: float):
        if os.getenv("WETWARE_BACKEND") == "cortical":
            return self.cl_device.stimulate(currents, duration_ms)
        return self.simulated_dish.stimulate(currents, duration_ms)`
    },
    'fep': {
      title: 'FreeEnergyTrainer (FEP Closed Loop)',
      badge: 'KARL FRISTON FREE ENERGY PRINCIPLE',
      summary: 'Matches target output -> rhythmic gamma reward pulses. Mismatches -> Poisson chaotic punishment. Driving STDP to minimize surprise.',
      code: `if output_match == target:
    dish.apply_feedback(rhythmic_gamma_pattern, duration_ms=100.0)
else:
    dish.apply_feedback(poisson_chaos_pattern, duration_ms=100.0)`
    },
    'gate': {
      title: 'Plasticity & Stability Gating',
      badge: '3-FACTOR ELIGIBILITY TRACES',
      summary: 'Strictly disables ordinary STDP during feedback pulses. Decouples weight modification into scalar neuromodulation: Delta W = eta * M * E.',
      code: `def apply_three_factor_update(modulator: float):
    dw = eta * modulator * eligibility * sign
    W = np.clip(W + dw, -w_max, w_max) * mask
    apply_homeostatic_scaling()`
    },
    'dish': {
      title: 'LIF Dish Substrate',
      badge: '2D SPATIAL TOPOLOGY (PROTOCOL 003)',
      summary: 'Leaky Integrate-and-Fire neural network with distance-dependent exponential connectivity P = min(1, c*exp(-(d/sigma)^2)) and Dale\'s principle.',
      code: `cfg = DishConfig(
    n_neurons=384,
    topology="spatial",
    spatial_dimensions=2,
    target_connection_density=0.15
)`
    }
  };

  function initFlowTree() {
    const nodes = document.querySelectorAll('.bio-tree-node');
    const inspector = document.getElementById('bio-inspector-body');
    if (!nodes.length || !inspector) return;

    nodes.forEach(node => {
      node.addEventListener('click', () => {
        nodes.forEach(n => n.classList.remove('active-node'));
        node.classList.add('active-node');
        const key = node.dataset.nodeKey;
        const info = nodeDetails[key];
        if (info) {
          inspector.innerHTML = `
            <div class="bio-inspector-header">
              <span class="bio-node-badge">${info.badge}</span>
              <span class="bio-badge bio-badge-real">INSPECTED</span>
            </div>
            <div class="bio-inspector-title">${info.title}</div>
            <p style="font-size: 0.88rem; margin: 0.4rem 0 0.8rem; color: var(--bio-fg);">${info.summary}</p>
            <div class="bio-code-snippet">${escapeHtml(info.code)}</div>
          `;
        }
      });
    });
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ==========================================================================
     3. Global Page Initialization
     ========================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    window.bioDish = new BioDishSimulation('bio-dish-canvas');
    initFlowTree();

    // Attach UI control listeners
    const btnStimA = document.getElementById('btn-stim-a');
    const btnStimB = document.getElementById('btn-stim-b');
    const btnReward = document.getElementById('btn-fep-reward');
    const btnPunish = document.getElementById('btn-fep-punish');
    const btnTopology = document.getElementById('btn-toggle-topology');
    const btnReset = document.getElementById('btn-reset-dish');
    const sliderNoise = document.getElementById('slider-noise');

    if (btnStimA) btnStimA.addEventListener('click', () => window.bioDish.injectStimulus('A'));
    if (btnStimB) btnStimB.addEventListener('click', () => window.bioDish.injectStimulus('B'));
    if (btnReward) btnReward.addEventListener('click', () => window.bioDish.injectStimulus('reward'));
    if (btnPunish) btnPunish.addEventListener('click', () => window.bioDish.injectStimulus('punish'));

    if (btnTopology) {
      btnTopology.addEventListener('click', () => {
        const cur = window.bioDish.topology;
        window.bioDish.topology = cur === 'spatial' ? 'random' : 'spatial';
        btnTopology.textContent = window.bioDish.topology === 'spatial' ? 'Topology: 2D Spatial (003)' : 'Topology: Random 15% (001)';
        window.bioDish.initDish();
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', () => {
        window.bioDish.spikesA = 0;
        window.bioDish.spikesB = 0;
        window.bioDish.totalSpikes = 0;
        window.bioDish.initDish();
      });
    }

    if (sliderNoise) {
      sliderNoise.addEventListener('input', (e) => {
        window.bioDish.noiseSigma = parseFloat(e.target.value);
        const disp = document.getElementById('noise-val-disp');
        if (disp) disp.textContent = e.target.value;
      });
    }
  });

})();
