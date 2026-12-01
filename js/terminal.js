/* ==========================================================
   terminal.js
   A small command bar for navigating the page.
   It does NOT run shell commands: input is matched against the
   fixed COMMANDS table below, nothing else.
   ========================================================== */
(() => {
  'use strict';

  const GITHUB_URL = 'https://github.com/clarencelanaria';

  const form = document.getElementById('terminal-form');
  const input = document.getElementById('terminal-input');
  const output = document.getElementById('terminal-output');
  const clearBtn = document.getElementById('terminal-clear');
  if (!form || !input || !output) return;

  /* ---------- Output helpers ---------- */

  // Add one line of text. textContent is used, so typed text can never become HTML.
  function print(text, type) {
    const line = document.createElement('p');
    line.className = 'terminal-line' + (type ? ` is-${type}` : '');
    line.textContent = text;
    output.appendChild(line);
    output.scrollTop = output.scrollHeight; // keep the newest line visible
  }

  function clearOutput() {
    output.textContent = '';
  }

  // Scroll the page to a section and report it in the terminal.
  function goTo(sectionId, message) {
    const target = document.getElementById(sectionId);
    if (!target) {
      print(`Section "${sectionId}" was not found on this page.`, 'error');
      return;
    }
    print(message);
    target.scrollIntoView(); // smooth or instant follows the CSS scroll-behavior setting
  }

  /* ---------- Command table ---------- */
  const COMMANDS = {
    help: {
      description: 'Show available commands',
      run: () => {
        print('Available commands:');
        Object.keys(COMMANDS).forEach((name) => {
          print(`  ${name.padEnd(9)}${COMMANDS[name].description}`);
        });
      }
    },
    about: {
      description: 'Go to the About section',
      run: () => goTo('about', 'Opening About...')
    },
    projects: {
      description: 'Go to the Projects section',
      run: () => goTo('projects', 'Opening Projects...')
    },
    skills: {
      description: 'Go to the Technical Skills section',
      run: () => goTo('skills', 'Opening Skills...')
    },
    contact: {
      description: 'Go to the Contact section',
      run: () => goTo('contact', 'Opening Contact...')
    },
    github: {
      description: 'Open GitHub in a new tab',
      run: () => {
        print('Opening github.com/clarencelanaria in a new tab...');
        window.open(GITHUB_URL, '_blank', 'noopener,noreferrer');
      }
    },
    clear: {
      description: 'Clear the terminal output',
      run: clearOutput
    }
  };

  /* ---------- Running a command ---------- */
  const history = [];
  let historyIndex = 0; // position while browsing history with the arrow keys

  function runCommand(raw) {
    const name = raw.trim().toLowerCase();
    if (!name) return;

    history.push(name);
    historyIndex = history.length;

    // "clear" empties the output, so it should not echo the command first.
    if (name !== 'clear') print(name, 'cmd');

    // hasOwnProperty avoids matching inherited names like "constructor".
    if (Object.prototype.hasOwnProperty.call(COMMANDS, name)) {
      COMMANDS[name].run();
    } else {
      print("Command not found. Type 'help' to see available commands.", 'error');
    }
  }

  /* ---------- Events ---------- */
  form.addEventListener('submit', (event) => {
    event.preventDefault(); // stop the page from reloading
    runCommand(input.value);
    input.value = '';
  });

  // Up/Down arrows step through earlier commands. Other keys behave normally,
  // so Tab and the rest of keyboard navigation are untouched.
  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' && history.length) {
      event.preventDefault();
      historyIndex = Math.max(0, historyIndex - 1);
      input.value = history[historyIndex];
    } else if (event.key === 'ArrowDown' && history.length) {
      event.preventDefault();
      historyIndex = Math.min(history.length, historyIndex + 1);
      input.value = history[historyIndex] || '';
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      clearOutput();
      input.focus();
    });
  }

  /* ---------- Welcome message ---------- */
  print('Welcome to the portfolio command bar.');
  print("Type 'help' to see available commands.");
})();