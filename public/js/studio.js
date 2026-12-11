// Pro Per-Slice Pixel Art Studio (128x128 per frame across 8x6 hero_webp_sheet.png)
import { charImg, charLoaded, drawCharacter } from './sprites.js';

const CELL = 128;
const ZOOM_LEVELS = [2, 3, 4, 6, 8];

export const GBA_PALETTE = [
  '#2c1d18', '#5c3d2e', '#8d5b4c', '#c68c63', '#e8b896', '#f6d2b5', '#fff2e2', '#ffffff',
  '#c04851', '#e76f51', '#f4a261', '#f5d76e', '#a7c957', '#6a994e', '#2a9d8f', '#4e8098',
  '#3d5a80', '#2b2d42', '#6d597a', '#b56576', '#ff8fab', '#00f5d4', '#fee440', '#9b5de5',
];

export class PixelStudio {
  constructor(onSave) {
    this.onSave = onSave;
    this.open = false;
    this.draft = null;

    this.activeRow = 1; // Idle R
    this.activeCol = 0; // Frame 1..6 (0..5)
    this.zoomIdx = 1;   // 3x default (384x384)
    this.tool = 'pencil';
    this.brushSize = 1;
    this.color = '#d96b43';
    this.mirrorX = false;
    this.onionSkin = false;
    this.showGrid = true;
    this.previewAnim = 'idle';

    this.isDrawing = false;
    this.lineStart = null;
    this.lineEnd = null;

    this.sliceCanvases = {}; // "r_c" -> 64x64 canvas
    this.dirtyKeys = new Set();
    this.history = {};
    this.redoStack = {};
    this.thumbCanvases = [];

    this.bindDOM();
    this.startPreviewLoop();
  }

  get zoom() {
    return ZOOM_LEVELS[this.zoomIdx];
  }

  get activeKey() {
    return `${this.activeRow}_${this.activeCol}`;
  }

  bindDOM() {
    this.modal = document.getElementById('studio-modal');
    this.canvas = document.getElementById('studio-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.zoomLabel = document.getElementById('studio-zoom-label');

    this.previewCanvas = document.getElementById('studio-preview');
    this.previewCanvas.width = 128;
    this.previewCanvas.height = 140;
    this.previewCtx = this.previewCanvas.getContext('2d');
    this.previewCtx.imageSmoothingEnabled = false;

    document.getElementById('studio-close').addEventListener('click', () => this.hide());
    document.getElementById('studio-save').addEventListener('click', () => this.save());

    // Build 6-frame strip selector
    const strip = document.getElementById('studio-frame-strip');
    strip.innerHTML = '';
    this.thumbCanvases = [];
    for (let c = 0; c < 6; c++) {
      const btn = document.createElement('button');
      btn.className = 'frame-thumb' + (c === 0 ? ' active' : '');
      btn.dataset.frameIdx = String(c);
      const tc = document.createElement('canvas');
      tc.width = CELL;
      tc.height = CELL;
      const lbl = document.createElement('span');
      lbl.textContent = `F${c + 1}`;
      btn.appendChild(tc);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        this.activeCol = c;
        this.updateFrameStripActive();
        this.renderEditor();
      });
      strip.appendChild(btn);
      this.thumbCanvases.push(tc);
    }

    // Palette
    const palEl = document.getElementById('studio-palette');
    palEl.innerHTML = '';
    for (const hex of GBA_PALETTE) {
      const sw = document.createElement('button');
      sw.className = 'swatch';
      sw.style.background = hex;
      sw.title = hex;
      sw.addEventListener('click', () => this.setColor(hex));
      palEl.appendChild(sw);
    }

    this.colorInput = document.getElementById('studio-color-picker');
    this.colorInput.addEventListener('input', (e) => this.setColor(e.target.value));

    // Animation row tabs
    document.querySelectorAll('[data-studio-row]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeRow = Number(btn.dataset.studioRow);
        document.querySelectorAll('[data-studio-row]').forEach((b) => b.classList.toggle('active', b === btn));
        this.refreshFrameStripThumbs();
        this.renderEditor();
      });
    });

    // Tools
    document.querySelectorAll('[data-studio-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.tool = btn.dataset.studioTool;
        document.querySelectorAll('[data-studio-tool]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // Zoom controls
    document.getElementById('studio-zoom-in').addEventListener('click', () => this.setZoom(this.zoomIdx + 1));
    document.getElementById('studio-zoom-out').addEventListener('click', () => this.setZoom(this.zoomIdx - 1));
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.setZoom(this.zoomIdx + (e.deltaY < 0 ? 1 : -1));
    }, { passive: false });

    // Toggles
    document.getElementById('studio-mirror').addEventListener('change', (e) => {
      this.mirrorX = e.target.checked;
      this.renderEditor();
    });
    document.getElementById('studio-onion').addEventListener('change', (e) => {
      this.onionSkin = e.target.checked;
      this.renderEditor();
    });
    document.getElementById('studio-grid').addEventListener('change', (e) => {
      this.showGrid = e.target.checked;
      this.renderEditor();
    });
    document.getElementById('studio-brush-size').addEventListener('change', (e) => {
      this.brushSize = Number(e.target.value) || 1;
    });

    document.getElementById('studio-undo').addEventListener('click', () => this.undo());
    document.getElementById('studio-redo').addEventListener('click', () => this.redo());

    document.getElementById('studio-clear-slice').addEventListener('click', () => {
      this.pushHistory();
      const c = this.getSliceCanvas(this.activeRow, this.activeCol);
      c.getContext('2d').clearRect(0, 0, CELL, CELL);
      this.markDirty(this.activeKey);
      this.renderEditor();
    });

    document.getElementById('studio-reset-slice').addEventListener('click', () => {
      this.pushHistory();
      const key = this.activeKey;
      const c = this.getSliceCanvas(this.activeRow, this.activeCol);
      const lctx = c.getContext('2d');
      lctx.clearRect(0, 0, CELL, CELL);
      if (charLoaded) {
        lctx.drawImage(charImg, this.activeCol * CELL, this.activeRow * CELL, CELL, CELL, 0, 0, CELL, CELL);
      }
      this.dirtyKeys.delete(key);
      if (this.draft?.spriteEdits) delete this.draft.spriteEdits[key];
      this.refreshFrameStripThumbs();
      this.renderEditor();
    });

    document.getElementById('studio-copy-next').addEventListener('click', () => {
      const nextCol = (this.activeCol + 1) % 6;
      const src = this.getSliceCanvas(this.activeRow, this.activeCol);
      this.activeCol = nextCol;
      this.pushHistory();
      const dst = this.getSliceCanvas(this.activeRow, nextCol);
      const dctx = dst.getContext('2d');
      dctx.clearRect(0, 0, CELL, CELL);
      dctx.drawImage(src, 0, 0);
      this.markDirty(`${this.activeRow}_${nextCol}`);
      this.updateFrameStripActive();
      this.renderEditor();
    });

    document.getElementById('studio-flip-opp').addEventListener('click', () => {
      const oppRow = this.activeRow % 2 === 0 ? this.activeRow + 1 : this.activeRow - 1;
      const src = this.getSliceCanvas(this.activeRow, this.activeCol);
      this.activeRow = oppRow;
      document.querySelectorAll('[data-studio-row]').forEach((b) => b.classList.toggle('active', Number(b.dataset.studioRow) === oppRow));
      this.pushHistory();
      const dst = this.getSliceCanvas(oppRow, this.activeCol);
      const dctx = dst.getContext('2d');
      dctx.clearRect(0, 0, CELL, CELL);
      dctx.save();
      dctx.translate(CELL, 0);
      dctx.scale(-1, 1);
      dctx.drawImage(src, 0, 0);
      dctx.restore();
      this.markDirty(`${oppRow}_${this.activeCol}`);
      this.refreshFrameStripThumbs();
      this.renderEditor();
    });

    // Preview animation toggles
    document.querySelectorAll('[data-preview-anim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.previewAnim = btn.dataset.previewAnim;
        document.querySelectorAll('[data-preview-anim]').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // Pointer drawing
    const getPixelCoords = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = Math.floor(((e.clientX - rect.left) / rect.width) * CELL);
      const py = Math.floor(((e.clientY - rect.top) / rect.height) * CELL);
      return [Math.max(0, Math.min(CELL - 1, px)), Math.max(0, Math.min(CELL - 1, py))];
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const [px, py] = getPixelCoords(e);
      if (this.tool === 'picker') {
        this.pickColorAt(px, py);
        return;
      }
      this.pushHistory();
      if (this.tool === 'fill') {
        this.floodFill(px, py, this.color);
        if (this.mirrorX) this.floodFill(CELL - 1 - px, py, this.color);
        this.markDirty(this.activeKey);
        this.renderEditor();
        return;
      }
      if (this.tool === 'line') {
        this.isDrawing = true;
        this.lineStart = [px, py];
        this.lineEnd = [px, py];
        this.renderEditor();
        return;
      }
      this.isDrawing = true;
      this.applyBrush(px, py);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.isDrawing) return;
      const [px, py] = getPixelCoords(e);
      if (this.tool === 'line') {
        this.lineEnd = [px, py];
        this.renderEditor();
      } else {
        this.applyBrush(px, py);
      }
    });

    window.addEventListener('pointerup', () => {
      if (!this.isDrawing) return;
      if (this.tool === 'line' && this.lineStart && this.lineEnd) {
        this.drawPixelLine(this.lineStart[0], this.lineStart[1], this.lineEnd[0], this.lineEnd[1]);
        if (this.mirrorX) {
          this.drawPixelLine(CELL - 1 - this.lineStart[0], this.lineStart[1], CELL - 1 - this.lineEnd[0], this.lineEnd[1]);
        }
        this.lineStart = null;
        this.lineEnd = null;
      }
      this.isDrawing = false;
      this.markDirty(this.activeKey);
      this.renderEditor();
    });
  }

  setZoom(nextIdx) {
    this.zoomIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, nextIdx));
    this.canvas.width = CELL * this.zoom;
    this.canvas.height = CELL * this.zoom;
    this.zoomLabel.textContent = `${this.zoom}×`;
    this.renderEditor();
  }

  setColor(hex) {
    this.color = hex;
    this.colorInput.value = hex;
    if (this.tool === 'eraser' || this.tool === 'picker') {
      this.tool = 'pencil';
      document.querySelectorAll('[data-studio-tool]').forEach((b) => b.classList.toggle('active', b.dataset.studioTool === 'pencil'));
    }
  }

  getSliceCanvas(row, col) {
    const key = `${row}_${col}`;
    if (this.sliceCanvases[key]) return this.sliceCanvases[key];

    const c = document.createElement('canvas');
    c.width = CELL;
    c.height = CELL;
    const lctx = c.getContext('2d');
    lctx.imageSmoothingEnabled = false;

    const saved = this.draft?.spriteEdits?.[key];
    if (saved) {
      this.dirtyKeys.add(key);
      const img = new Image();
      img.onload = () => {
        lctx.clearRect(0, 0, CELL, CELL);
        lctx.drawImage(img, 0, 0, CELL, CELL);
        this.refreshFrameStripThumbs();
        this.renderEditor();
      };
      img.src = saved;
    } else if (charLoaded) {
      lctx.drawImage(charImg, col * CELL, row * CELL, CELL, CELL, 0, 0, CELL, CELL);
    }

    this.sliceCanvases[key] = c;
    return c;
  }

  markDirty(key) {
    this.dirtyKeys.add(key);
    if (!this.draft.spriteEdits) this.draft.spriteEdits = {};
    this.draft.spriteEdits[key] = this.sliceCanvases[key].toDataURL('image/png');
    this.refreshFrameStripThumbs();
  }

  updateFrameStripActive() {
    document.querySelectorAll('#studio-frame-strip .frame-thumb').forEach((b, i) => {
      b.classList.toggle('active', i === this.activeCol);
    });
  }

  refreshFrameStripThumbs() {
    for (let c = 0; c < 6; c++) {
      const tc = this.thumbCanvases[c];
      if (!tc) continue;
      const tctx = tc.getContext('2d');
      tctx.clearRect(0, 0, CELL, CELL);
      tctx.imageSmoothingEnabled = false;
      tctx.drawImage(this.getSliceCanvas(this.activeRow, c), 0, 0);
    }
  }

  show(currentAppearance) {
    this.draft = JSON.parse(JSON.stringify(currentAppearance));
    if (!this.draft.spriteEdits) this.draft.spriteEdits = {};
    this.sliceCanvases = {};
    this.dirtyKeys = new Set(Object.keys(this.draft.spriteEdits));
    this.history = {};
    this.redoStack = {};

    this.open = true;
    this.modal.classList.remove('hidden');
    this.setZoom(this.zoomIdx);
    this.updateFrameStripActive();
    this.refreshFrameStripThumbs();
    this.renderEditor();
  }

  hide() {
    this.open = false;
    this.modal.classList.add('hidden');
  }

  pushHistory() {
    const key = this.activeKey;
    const c = this.getSliceCanvas(this.activeRow, this.activeCol);
    const snap = c.getContext('2d').getImageData(0, 0, CELL, CELL);
    if (!this.history[key]) this.history[key] = [];
    this.history[key].push(snap);
    if (this.history[key].length > 30) this.history[key].shift();
    this.redoStack[key] = [];
  }

  undo() {
    const key = this.activeKey;
    const stack = this.history[key];
    if (!stack || !stack.length) return;
    const c = this.getSliceCanvas(this.activeRow, this.activeCol);
    const lctx = c.getContext('2d');
    if (!this.redoStack[key]) this.redoStack[key] = [];
    this.redoStack[key].push(lctx.getImageData(0, 0, CELL, CELL));
    lctx.putImageData(stack.pop(), 0, 0);
    this.markDirty(key);
    this.renderEditor();
  }

  redo() {
    const key = this.activeKey;
    const rstack = this.redoStack[key];
    if (!rstack || !rstack.length) return;
    const c = this.getSliceCanvas(this.activeRow, this.activeCol);
    const lctx = c.getContext('2d');
    this.history[key].push(lctx.getImageData(0, 0, CELL, CELL));
    lctx.putImageData(rstack.pop(), 0, 0);
    this.markDirty(key);
    this.renderEditor();
  }

  applyBrush(x, y) {
    const lctx = this.getSliceCanvas(this.activeRow, this.activeCol).getContext('2d');
    const size = this.brushSize;
    const drawAt = (bx, by) => {
      if (this.tool === 'eraser') lctx.clearRect(bx, by, size, size);
      else {
        lctx.fillStyle = this.color;
        lctx.fillRect(bx, by, size, size);
      }
    };
    drawAt(x, y);
    if (this.mirrorX) drawAt(CELL - size - x, y);
    this.markDirty(this.activeKey);
    this.renderEditor();
  }

  drawPixelLine(x0, y0, x1, y1) {
    const lctx = this.getSliceCanvas(this.activeRow, this.activeCol).getContext('2d');
    const size = this.brushSize;
    lctx.fillStyle = this.color;
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      lctx.fillRect(x0, y0, size, size);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  pickColorAt(x, y) {
    const c = this.getSliceCanvas(this.activeRow, this.activeCol);
    const data = c.getContext('2d').getImageData(x, y, 1, 1).data;
    if (data[3] > 0) {
      const hex = '#' + [data[0], data[1], data[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      this.setColor(hex);
    }
  }

  floodFill(sx, sy, fillHex) {
    const lctx = this.getSliceCanvas(this.activeRow, this.activeCol).getContext('2d');
    const img = lctx.getImageData(0, 0, CELL, CELL);
    const d = img.data;
    const idx0 = (sy * CELL + sx) * 4;
    const tr = d[idx0], tg = d[idx0 + 1], tb = d[idx0 + 2], ta = d[idx0 + 3];
    const num = parseInt(fillHex.replace('#', ''), 16);
    const fr = (num >> 16) & 255, fg = (num >> 8) & 255, fb = num & 255, fa = 255;
    if (tr === fr && tg === fg && tb === fb && ta === fa) return;

    const stack = [[sx, sy]];
    const visited = new Uint8Array(CELL * CELL);
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || x >= CELL || y < 0 || y >= CELL) continue;
      const p = y * CELL + x;
      if (visited[p]) continue;
      const i = p * 4;
      if (d[i] !== tr || d[i + 1] !== tg || d[i + 2] !== tb || d[i + 3] !== ta) continue;
      visited[p] = 1;
      d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = fa;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    lctx.putImageData(img, 0, 0);
  }

  renderEditor() {
    if (!this.draft) return;
    const z = this.zoom;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Checkerboard
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#2b2430' : '#231d28';
        ctx.fillRect(x * z, y * z, z, z);
      }
    }

    // Onion skin (previous frame)
    if (this.onionSkin && this.activeCol > 0) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.getSliceCanvas(this.activeRow, this.activeCol - 1), 0, 0, CELL * z, CELL * z);
      ctx.restore();
    }

    // Active slice
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.getSliceCanvas(this.activeRow, this.activeCol), 0, 0, CELL * z, CELL * z);

    // Line tool preview
    if (this.isDrawing && this.tool === 'line' && this.lineStart && this.lineEnd) {
      ctx.fillStyle = this.color;
      ctx.globalAlpha = 0.7;
      let [x0, y0] = this.lineStart;
      const [x1, y1] = this.lineEnd;
      let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
      let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
      let err = dx + dy;
      while (true) {
        ctx.fillRect(x0 * z, y0 * z, this.brushSize * z, this.brushSize * z);
        if (x0 === x1 && y0 === y1) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x0 += sx; }
        if (e2 <= dx) { err += dx; y0 += sy; }
      }
      ctx.globalAlpha = 1;
    }

    if (this.showGrid && z >= 4) {
      ctx.strokeStyle = 'rgba(255, 245, 225, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= CELL; x++) {
        ctx.moveTo(x * z + 0.5, 0);
        ctx.lineTo(x * z + 0.5, CELL * z);
      }
      for (let y = 0; y <= CELL; y++) {
        ctx.moveTo(0, y * z + 0.5);
        ctx.lineTo(CELL * z, y * z + 0.5);
      }
      ctx.stroke();
    }

    if (this.mirrorX) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo((CELL / 2) * z, 0);
      ctx.lineTo((CELL / 2) * z, CELL * z);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  startPreviewLoop() {
    const tick = (now) => {
      if (this.open && this.draft) {
        const pctx = this.previewCtx;
        pctx.clearRect(0, 0, 128, 140);
        pctx.fillStyle = '#2e2438';
        pctx.fillRect(0, 0, 128, 140);
        pctx.fillStyle = '#5c4738';
        pctx.fillRect(14, 118, 100, 12);
        pctx.fillStyle = '#7a5f4a';
        pctx.fillRect(14, 118, 100, 3);

        const facing = this.activeRow % 2 === 0 ? -1 : 1;
        drawCharacter(pctx, this.draft, 64, 120, {
          scale: 2,
          facing,
          anim: this.previewAnim,
          time: now / 1000,
        });
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  save() {
    if (!this.draft) return;
    const out = {};
    for (const key of this.dirtyKeys) {
      if (this.sliceCanvases[key]) {
        out[key] = this.sliceCanvases[key].toDataURL('image/png');
      }
    }
    this.draft.spriteEdits = out;
    this.onSave(this.draft);
    this.hide();
  }
}
