/* ==========================================================
   architecture.js
   Interactive LaundryMatic system diagram.

   projects.js opens the case study, finds <div data-architecture>,
   and calls window.PortfolioArch.mount(thatElement).
   The diagram is plain HTML/CSS: buttons for nodes, one info panel.
   It is an illustration only. It is not connected to real hardware.
   ========================================================== */
(() => {
  'use strict';

  /* Data flow, in pipeline order.
     Actual hardware path:
     Load Cell > HX711 > Arduino UNO > USB Serial > Node.js Bridge
     > Firebase Realtime Database > Web Dashboard / Mobile App */
  const NODES = [
    {
      id: 'sensor',
      name: 'Load Cell + HX711',
      position: 'Step 1 of 6 · Start of the pipeline (hardware)',
      description: 'The load cell measures the weight placed on the scale. The HX711 module reads the load cell signal and makes it available to the Arduino as a digital measurement.',
      input: 'Physical weight applied to the load cell.',
      output: 'Sensor readings passed to the Arduino UNO.',
      technology: 'Load cell, HX711.'
    },
    {
      id: 'arduino',
      name: 'Arduino UNO',
      position: 'Step 2 of 6 · Hardware controller',
      description: 'The Arduino UNO reads the load cell measurements through the HX711 module and sends formatted weight data through USB serial communication.',
      input: 'Sensor readings from HX711.',
      output: 'Processed weight data transmitted over serial.',
      technology: 'Arduino UNO, C++, HX711_ADC.'
    },
    {
      id: 'bridge',
      name: 'Node.js Serial Bridge',
      position: 'Step 3 of 6 · Connects hardware to the cloud',
      description: 'A Node.js program running on a Windows computer receives the serial data over USB and forwards the weight readings to Firebase using the Firebase Admin SDK. The Arduino itself does not connect to Firebase.',
      input: 'Weight data received over USB serial from the Arduino UNO.',
      output: 'Weight readings written to Firebase Realtime Database.',
      technology: 'Node.js, JavaScript, Firebase Admin SDK.'
    },
    {
      id: 'firebase',
      name: 'Firebase Realtime Database',
      position: 'Step 4 of 6 · Central data store',
      description: 'Firebase Realtime Database receives and stores live weight information, allowing connected application components to retrieve synchronized data.',
      input: 'Weight data forwarded by the Node.js bridge.',
      output: 'Updated live weight information.',
      technology: 'Firebase Realtime Database.'
    },
    {
      id: 'dashboard',
      name: 'Web Admin Dashboard',
      position: 'Step 5 of 6 · Administrator interface',
      description: 'The web dashboard displays live weight and supports laundry management, QR scanning, and thermal receipt printing.',
      input: 'Synchronized weight and order data from Firebase.',
      output: 'Laundry order management and 58mm thermal receipts.',
      technology: 'JavaScript, Firebase Realtime Database, Firebase Hosting.'
    },
    {
      id: 'mobile',
      name: 'React Native Mobile App',
      position: 'Step 6 of 6 · Customer interface',
      description: 'The customer app provides order information and mobile functionality, including push notification integration.',
      input: 'Order data synchronized through Firebase.',
      output: 'Order information and notifications for the customer.',
      technology: 'React Native, Expo, Firebase.'
    }
  ];

  // Labels shown on the connector between two nodes (index = node it leaves from).
  const LINK_LABELS = { 1: 'USB Serial', 2: 'Firebase Admin SDK' };

  const FLOW_TEXT = 'Load Cell → HX711 → Arduino UNO → USB Serial → Node.js Bridge → Firebase Realtime Database → Web Dashboard / Mobile App';

  const esc = (value) => String(value).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const nodeButton = (node, index) => `
    <button type="button" class="arch-node" data-index="${index}" aria-pressed="false">
      <span class="arch-num">0${index + 1}</span>
      <span class="arch-name">${esc(node.name)}</span>
    </button>`;

  const linkMarkup = (index) => `
    <div class="arch-link" aria-hidden="true">${LINK_LABELS[index] ? `<span>${esc(LINK_LABELS[index])}</span>` : ''}</div>`;

  function mount(root) {
    if (!root) return;

    // Build the static structure once. Selecting a node only changes classes and text.
    root.innerHTML = `
      <div class="arch-flow" role="group" aria-label="LaundryMatic system architecture, 6 components">
        ${nodeButton(NODES[0], 0)}${linkMarkup(0)}
        ${nodeButton(NODES[1], 1)}${linkMarkup(1)}
        ${nodeButton(NODES[2], 2)}${linkMarkup(2)}
        ${nodeButton(NODES[3], 3)}${linkMarkup(3)}
        <div class="arch-branch">${nodeButton(NODES[4], 4)}${nodeButton(NODES[5], 5)}</div>
      </div>

      <div class="arch-panel" aria-live="polite">
        <h4 data-arch="title"></h4>
        <p class="arch-position" data-arch="position"></p>
        <p data-arch="description"></p>
        <dl class="arch-detail" data-arch="details">
          <div><dt>Input</dt><dd data-arch="input"></dd></div>
          <div><dt>Output</dt><dd data-arch="output"></dd></div>
          <div><dt>Technology</dt><dd data-arch="technology"></dd></div>
        </dl>
        <div class="arch-controls">
          <button type="button" class="btn btn-secondary btn-sm" data-arch-action="prev">Previous</button>
          <button type="button" class="btn btn-secondary btn-sm" data-arch-action="next">Next</button>
          <button type="button" class="btn btn-ghost btn-sm" data-arch-action="reset">View all</button>
        </div>
        <p class="arch-note">This diagram illustrates the system design. It is not connected to the running hardware and shows no live data.</p>
      </div>`;

    const flow = root.querySelector('.arch-flow');
    const nodeEls = Array.from(root.querySelectorAll('.arch-node'));
    const panel = root.querySelector('.arch-panel');
    const field = (name) => panel.querySelector(`[data-arch="${name}"]`);
    const prevBtn = panel.querySelector('[data-arch-action="prev"]');
    const nextBtn = panel.querySelector('[data-arch-action="next"]');

    let current = -1; // -1 means "view all" (nothing selected)

    function render() {
      const overview = current === -1;
      const node = NODES[current];

      nodeEls.forEach((el, i) => {
        const active = i === current;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-pressed', String(active));
      });
      flow.classList.toggle('is-dimmed', !overview);

      field('title').textContent = overview ? 'System overview' : node.name;
      field('position').textContent = overview ? '6 components · select one to explore it' : node.position;
      field('description').textContent = overview ? FLOW_TEXT : node.description;
      field('details').hidden = overview;
      if (!overview) {
        field('input').textContent = node.input;
        field('output').textContent = node.output;
        field('technology').textContent = node.technology;
      }

      // Previous is disabled at the start; Next is disabled at the last node.
      prevBtn.disabled = current <= 0;
      nextBtn.disabled = current === NODES.length - 1;
    }

    function select(index, scrollToPanel) {
      current = Math.max(-1, Math.min(NODES.length - 1, index));
      render();
      // On narrow screens the panel can sit below the visible area.
      if (scrollToPanel && current !== -1) panel.scrollIntoView({ block: 'nearest' });
    }

    // One click listener for every node and control (event delegation).
    root.addEventListener('click', (event) => {
      const node = event.target.closest('.arch-node');
      if (node) {
        select(Number(node.dataset.index), true);
        return;
      }
      const action = event.target.closest('[data-arch-action]');
      if (!action) return;
      if (action.dataset.archAction === 'next') select(current + 1, true);
      if (action.dataset.archAction === 'prev') select(current - 1, true);
      if (action.dataset.archAction === 'reset') select(-1, false);
    });

    render();
  }

  window.PortfolioArch = { mount };
})();