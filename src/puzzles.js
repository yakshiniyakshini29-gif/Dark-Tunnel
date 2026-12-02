// Environmental Puzzles for DARK TUNNEL (G0247)

export function openPuzzleUI(puzzleType, playerInventory, onSolved, onClose) {
  const screen = document.getElementById('screen-puzzle');
  const titleEl = document.getElementById('puzzle-title');
  const descEl = document.getElementById('puzzle-desc');
  const bodyEl = document.getElementById('puzzle-body');
  const closeBtn = document.getElementById('puzzle-close');

  bodyEl.innerHTML = '';

  const close = () => {
    screen.classList.remove('active');
    onClose?.();
  };
  closeBtn.onclick = close;

  if (puzzleType === 'fuse_box') {
    const fuseCount = playerInventory.filter((i) => i === 'Fuse').length;
    titleEl.textContent = 'MAGNETIC GATE FUSE BOX';

    if (fuseCount < 2) {
      descEl.textContent = `Power offline. Insert 2 Copper Fuses to restore voltage (${fuseCount}/2 collected).`;
      const btn = document.createElement('button');
      btn.className = 'horror-btn';
      btn.textContent = 'STEP BACK';
      btn.onclick = close;
      bodyEl.appendChild(btn);
      screen.classList.add('active');
      return;
    }

    descEl.textContent = 'Fuses inserted! Align breakers to match the scratched plate: [ON] [OFF] [ON].';
    const state = [false, true, false];
    const target = [true, false, true];

    const grid = document.createElement('div');
    grid.className = 'puzzle-switches';

    const render = () => {
      grid.innerHTML = '';
      state.forEach((val, idx) => {
        const b = document.createElement('button');
        b.className = `puzzle-switch-btn ${val ? 'on' : ''}`;
        b.textContent = `RELAY ${idx + 1}\n${val ? 'ON' : 'OFF'}`;
        b.onclick = () => {
          state[idx] = !state[idx];
          render();
          if (state.every((v, i) => v === target[i])) {
            setTimeout(() => {
              screen.classList.remove('active');
              onSolved();
            }, 220);
          }
        };
        grid.appendChild(b);
      });
    };
    render();
    bodyEl.appendChild(grid);
  } else if (puzzleType === 'breaker_sequence') {
    titleEl.textContent = 'BLACKOUT ROUTING PANEL';
    descEl.textContent = 'Engage emergency breakers in order stamped on the casing: 2 → 4 → 1 → 3.';
    const order = [2, 4, 1, 3];
    let step = 0;

    const grid = document.createElement('div');
    grid.className = 'puzzle-switches';

    const rebuild = (errIdx = -1) => {
      grid.innerHTML = '';
      for (let num = 1; num <= 4; num++) {
        const done = order.indexOf(num) < step;
        const b = document.createElement('button');
        b.className = `puzzle-switch-btn ${done ? 'on' : ''} ${errIdx === num ? 'error' : ''}`;
        b.textContent = `BREAKER #${num}\n${done ? 'LOCKED' : 'IDLE'}`;
        b.onclick = () => {
          if (done) return;
          if (order[step] === num) {
            step++;
            rebuild();
            if (step === order.length) {
              setTimeout(() => {
                screen.classList.remove('active');
                onSolved();
              }, 220);
            }
          } else {
            step = 0;
            rebuild(num);
          }
        };
        grid.appendChild(b);
      }
    };
    rebuild();
    bodyEl.appendChild(grid);
  } else if (puzzleType === 'exit_lock') {
    const hasKey1 = playerInventory.includes('Sector Key A');
    const hasKey2 = playerInventory.includes('Sector Key B');
    titleEl.textContent = 'FINAL ESCAPE ELEVATOR LOCK';

    if (!hasKey1 || !hasKey2) {
      descEl.textContent = `Dual key authorization required before override. Collected: ${hasKey1 ? 'Key A ✓' : 'Key A ✗'} | ${hasKey2 ? 'Key B ✓' : 'Key B ✗'}`;
      const btn = document.createElement('button');
      btn.className = 'horror-btn';
      btn.textContent = 'RETURN TO TUNNEL';
      btn.onclick = close;
      bodyEl.appendChild(btn);
      screen.classList.add('active');
      return;
    }

    descEl.textContent = 'Both keys accepted! Dial the emergency sector code etched in blood: 2 - 4 - 7.';
    const digits = [0, 0, 0];
    const target = [2, 4, 7];

    const grid = document.createElement('div');
    grid.className = 'puzzle-switches';

    const render = () => {
      grid.innerHTML = '';
      digits.forEach((d, idx) => {
        const b = document.createElement('button');
        b.className = `puzzle-switch-btn ${d === target[idx] ? 'on' : ''}`;
        b.textContent = `DIAL ${idx + 1}\n[ ${d} ]`;
        b.onclick = () => {
          digits[idx] = (digits[idx] + 1) % 10;
          render();
        };
        grid.appendChild(b);
      });
    };
    render();
    bodyEl.appendChild(grid);

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'horror-btn primary';
    confirmBtn.textContent = 'ENGAGE ESCAPE LIFT';
    confirmBtn.onclick = () => {
      if (digits.every((v, i) => v === target[i])) {
        screen.classList.remove('active');
        onSolved();
      } else {
        descEl.textContent = 'INVALID CODE! Look closely at the emergency sector code: 2 - 4 - 7.';
      }
    };
    bodyEl.appendChild(confirmBtn);
  }

  screen.classList.add('active');
}
