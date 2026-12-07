/* ==========================================================
   cropper.js  -  a small image cropper for the admin (no libraries)

   Usage:
     const result = await AdminCrop.crop(file, { aspect: 1, width: 512, round: true, title: 'Crop profile picture' });
     result.status is 'ok'     -> result.file is the cropped File (or the original if "Use original" was clicked)
                       'cancel'-> the person closed the dialog
                       'error' -> result.message says what went wrong

   How it works: the crop frame stays fixed in the middle; you move and zoom the
   PICTURE underneath it. When you click "Crop", the part of the picture inside
   the frame is drawn onto a canvas, which becomes a new image file.
   ========================================================== */
(() => {
  'use strict';

  const MAX_ZOOM = 5;
  const FOCUSABLE = 'button, input[type="range"], [tabindex]:not([tabindex="-1"])';

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image.')); };
      img.src = url;
    });
  }

  const canvasToBlob = (canvas, type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));

  async function crop(file, options) {
    const { aspect = 1, width = 1024, round = false, title = 'Crop image' } = options || {};

    let loaded;
    try { loaded = await loadImage(file); } catch (err) { return { status: 'error', message: err.message }; }
    const { img, url } = loaded;
    const nw = img.naturalWidth, nh = img.naturalHeight;

    return new Promise((resolve) => {
      const lastFocus = document.activeElement;

      /* ----- build the dialog ----- */
      const overlay = el('div', 'crop-overlay');
      const panel = el('div', 'crop-panel');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', 'crop-title');

      const heading = el('h2', '', title); heading.id = 'crop-title';
      const hint = el('p', 'hint', 'Drag the picture to move it. Zoom with the slider, mouse wheel or pinch. Keyboard: arrow keys move, + and − zoom.');

      const stage = el('div', 'crop-stage');
      stage.tabIndex = 0;
      stage.setAttribute('aria-label', 'Crop area');
      const frame = el('div', 'crop-frame' + (round ? ' is-round' : ''));
      img.alt = ''; img.draggable = false;
      img.width = nw; img.height = nh;
      stage.append(img, frame);

      const zoomWrap = el('label', 'crop-zoom', 'Zoom');
      const zoomInput = el('input'); zoomInput.type = 'range'; zoomInput.min = '1'; zoomInput.max = String(MAX_ZOOM); zoomInput.step = '0.01'; zoomInput.value = '1';
      zoomWrap.appendChild(zoomInput);

      const actions = el('div', 'actions');
      const cancelBtn = el('button', 'btn btn-secondary', 'Cancel'); cancelBtn.type = 'button';
      const originalBtn = el('button', 'btn btn-ghost', 'Use original'); originalBtn.type = 'button';
      const cropBtn = el('button', 'btn btn-primary', 'Crop and use'); cropBtn.type = 'button';
      actions.append(cancelBtn, originalBtn, cropBtn);

      panel.append(heading, hint, stage, zoomWrap, actions);
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
      document.body.classList.add('modal-open');

      /* ----- geometry (all numbers are pixels inside the stage) ----- */
      const stageW = stage.clientWidth, stageH = stage.clientHeight, pad = 16;
      const fw = Math.min(stageW - pad * 2, (stageH - pad * 2) * aspect);
      const fh = fw / aspect;
      const fx = (stageW - fw) / 2, fy = (stageH - fh) / 2;
      Object.assign(frame.style, { left: fx + 'px', top: fy + 'px', width: fw + 'px', height: fh + 'px' });

      const minScale = Math.max(fw / nw, fh / nh); // smallest zoom that still covers the whole frame
      let zoom = 1, scale = minScale, ox = fx + (fw - nw * scale) / 2, oy = fy + (fh - nh * scale) / 2;

      // Keep the picture covering the frame (no empty edges).
      function clamp() {
        ox = Math.min(fx, Math.max(fx + fw - nw * scale, ox));
        oy = Math.min(fy, Math.max(fy + fh - nh * scale, oy));
      }
      function apply() {
        clamp();
        img.style.transform = `translate(${ox}px, ${oy}px) scale(${scale})`;
        zoomInput.value = String(zoom);
      }
      // Zoom while keeping the picture point under the frame centre fixed.
      function setZoom(next) {
        const z = Math.min(MAX_ZOOM, Math.max(1, next));
        const cx = fx + fw / 2, cy = fy + fh / 2;
        const px = (cx - ox) / scale, py = (cy - oy) / scale;
        zoom = z; scale = minScale * z;
        ox = cx - px * scale; oy = cy - py * scale;
        apply();
      }
      apply();

      /* ----- mouse / touch: drag to move, two fingers to zoom ----- */
      const pointers = new Map();
      let pinchStart = null;
      stage.addEventListener('pointerdown', (e) => {
        stage.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) {
          const [a, b] = [...pointers.values()];
          pinchStart = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
        }
        stage.classList.add('is-dragging');
      });
      stage.addEventListener('pointermove', (e) => {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        if (pointers.size === 1) {
          ox += e.clientX - p.x; oy += e.clientY - p.y;
          p.x = e.clientX; p.y = e.clientY;
          apply();
        } else if (pointers.size === 2 && pinchStart) {
          p.x = e.clientX; p.y = e.clientY;
          const [a, b] = [...pointers.values()];
          setZoom(pinchStart.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / pinchStart.dist));
        }
      });
      const endPointer = (e) => {
        pointers.delete(e.pointerId);
        pinchStart = null;
        if (!pointers.size) stage.classList.remove('is-dragging');
      };
      stage.addEventListener('pointerup', endPointer);
      stage.addEventListener('pointercancel', endPointer);
      stage.addEventListener('wheel', (e) => { e.preventDefault(); setZoom(zoom * (1 - e.deltaY * 0.0015)); }, { passive: false });
      zoomInput.addEventListener('input', () => setZoom(Number(zoomInput.value)));

      /* ----- keyboard ----- */
      stage.addEventListener('keydown', (e) => {
        const step = 12;
        if (e.key === 'ArrowLeft') ox += step;
        else if (e.key === 'ArrowRight') ox -= step;
        else if (e.key === 'ArrowUp') oy += step;
        else if (e.key === 'ArrowDown') oy -= step;
        else if (e.key === '+' || e.key === '=') { e.preventDefault(); setZoom(zoom + 0.15); return; }
        else if (e.key === '-' || e.key === '_') { e.preventDefault(); setZoom(zoom - 0.15); return; }
        else return;
        e.preventDefault();
        apply();
      });

      /* ----- finish ----- */
      function close(result) {
        document.removeEventListener('keydown', onKey, true);
        overlay.remove();
        document.body.classList.remove('modal-open');
        URL.revokeObjectURL(url);
        if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
        resolve(result);
      }

      async function doCrop() {
        cropBtn.disabled = true;
        // The part of the original picture that sits inside the frame:
        const sx = (fx - ox) / scale, sy = (fy - oy) / scale, sw = fw / scale, sh = fh / scale;
        const outW = Math.max(1, Math.min(width, Math.floor(sw))); // never enlarge beyond the source
        const outH = Math.max(1, Math.round(outW / aspect));
        const canvas = document.createElement('canvas');
        canvas.width = outW; canvas.height = outH;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

        // Keep PNG/WebP as they were (transparency); everything else becomes JPEG.
        const wanted = file.type === 'image/png' || file.type === 'image/webp' ? file.type : 'image/jpeg';
        const blob = await canvasToBlob(canvas, wanted, 0.92);
        if (!blob) { close({ status: 'error', message: 'Could not crop that image.' }); return; }
        const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[blob.type] || 'jpg';
        const base = (file.name || 'image').replace(/\.[^.]+$/, '');
        close({ status: 'ok', file: new File([blob], `${base}-cropped.${ext}`, { type: blob.type }) });
      }

      cancelBtn.addEventListener('click', () => close({ status: 'cancel' }));
      originalBtn.addEventListener('click', () => close({ status: 'ok', file }));
      cropBtn.addEventListener('click', doCrop);

      // Escape cancels. Tab stays inside the dialog.
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close({ status: 'cancel' }); return; }
        if (e.key !== 'Tab') return;
        const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter((x) => !x.disabled);
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      document.addEventListener('keydown', onKey, true);
      stage.focus();
    });
  }

  window.AdminCrop = { crop };
})();