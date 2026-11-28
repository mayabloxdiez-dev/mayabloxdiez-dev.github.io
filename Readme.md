```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Web Wavepot Clone</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: 'Courier New', Courier, monospace;
      background-color: #1a1a1a;
      color: #00ffcc;
      display: flex;
      flex-direction: column;
      height: 100vh;
      padding: 1rem;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
      border-bottom: 1px solid #333;
      padding-bottom: 0.5rem;
    }
    h1 {
      font-size: 1.5rem;
      color: #fff;
    }
    .controls {
      display: flex;
      gap: 0.5rem;
    }
    button {
      background: #333;
      color: #00ffcc;
      border: 1px solid #00ffcc;
      padding: 0.5rem 1rem;
      cursor: pointer;
      font-weight: bold;
    }
    button:hover {
      background: #00ffcc;
      color: #1a1a1a;
    }
    main {
      display: flex;
      flex: 1;
      gap: 1rem;
    }
    #editor {
      flex: 1;
      background: #252525;
      color: #f8f8f2;
      border: 1px solid #333;
      padding: 1rem;
      font-family: inherit;
      font-size: 14px;
      resize: none;
      outline: none;
      white-space: pre;
    }
    .sidebar {
      width: 300px;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    canvas {
      width: 100%;
      height: 120px;
      background: #000;
      border: 1px solid #333;
    }
    #log {
      flex: 1;
      background: #000;
      border: 1px solid #333;
      padding: 0.5rem;
      font-size: 0.8rem;
      color: #ff5555;
      overflow-y: auto;
    }
  </style>
</head>
<body>

  <header>
    <h1>Wavepot Clone</h1>
    <div class="controls">
      <button id="playBtn">Play / Evaluate</button>
      <button id="stopBtn">Stop</button>
    </div>
  </header>

  <main>
    <textarea id="editor" spellcheck="false">// Return stereo PCM signal between -1.0 and 1.0
// t = time in seconds, sample = current sample index
function dsp(t, sample) {
  // Simple Synthesizer Formula
  const note = 440; // A4
  const bass = 110; // A2
  
  // Oscillators
  const lead = Math.sin(2 * Math.PI * note * t);
  const kick = Math.sin(2 * Math.PI * bass * Math.exp(-15 * (t % 0.5)));
  
  const mix = (lead * 0.3) + (kick * 0.7);
  
  // Return [leftChannel, rightChannel]
  return [mix, mix];
}</textarea>

    <div class="sidebar">
      <canvas id="scope"></canvas>
      <div id="log">Status: Ready</div>
    </div>
  </main>

  <script>
    let audioCtx = null;
    let scriptNode = null;
    let analyser = null;
    let isPlaying = false;
    let currentDsp = null;

    const editor = document.getElementById('editor');
    const playBtn = document.getElementById('playBtn');
    const stopBtn = document.getElementById('stopBtn');
    const log = document.getElementById('log');
    const canvas = document.getElementById('scope');
    const canvasCtx = canvas.getContext('2d');

    // Compile code from editor textarea
    function compileCode() {
      try {
        const userCode = editor.value;
        const dspFn = new Function(`
          ${userCode}
          return typeof dsp === 'function' ? dsp : null;
        `)();

        if (!dspFn) throw new Error("No function 'dsp(t, sample)' declared.");
        
        currentDsp = dspFn;
        log.style.color = '#55ff55';
        log.textContent = 'Status: Compiled & Running';
      } catch (err) {
        log.style.color = '#ff5555';
        log.textContent = 'Error: ' + err.message;
      }
    }

    function startAudio() {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }

      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      compileCode();

      if (scriptNode) scriptNode.disconnect();

      const bufferSize = 2048;
      let sampleIndex = 0;

      // Create ScriptProcessorNode for dynamic audio buffer generation
      scriptNode = audioCtx.createScriptProcessor(bufferSize, 0, 2);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;

      scriptNode.onaudioprocess = function(e) {
        const left = e.outputBuffer.getChannelData(0);
        const right = e.outputBuffer.getChannelData(1);
        const sampleRate = audioCtx.sampleRate;

        for (let i = 0; i < bufferSize; i++) {
          const t = sampleIndex / sampleRate;
          let out = [0, 0];

          if (currentDsp) {
            try {
              out = currentDsp(t, sampleIndex);
            } catch (err) {
              currentDsp = null;
              log.style.color = '#ff5555';
              log.textContent = 'Runtime Error: ' + err.message;
            }
          }

          left[i] = Array.isArray(out) ? (out[0] || 0) : out;
          right[i] = Array.isArray(out) ? (out[1] || 0) : out;
          sampleIndex++;
        }
      };

      scriptNode.connect(analyser);
      analyser.connect(audioCtx.destination);
      isPlaying = true;
      drawScope();
    }

    function stopAudio() {
      if (scriptNode) {
        scriptNode.disconnect();
        scriptNode = null;
      }
      isPlaying = false;
      log.style.color = '#00ffcc';
      log.textContent = 'Status: Stopped';
    }

    // Oscilloscope visualizer
    function drawScope() {
      if (!isPlaying || !analyser) return;
      requestAnimationFrame(drawScope);

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      analyser.getByteTimeDomainData(dataArray);

      canvasCtx.fillStyle = '#000';
      canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

      canvasCtx.lineWidth = 2;
      canvasCtx.strokeStyle = '#00ffcc';
      canvasCtx.beginPath();

      const sliceWidth = canvas.width * 1.0 / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = v * canvas.height / 2;

        if (i === 0) canvasCtx.moveTo(x, y);
        else canvasCtx.lineTo(x, y);

        x += sliceWidth;
      }

      canvasCtx.lineTo(canvas.width, canvas.height / 2);
      canvasCtx.stroke();
    }

    playBtn.addEventListener('click', startAudio);
    stopBtn.addEventListener('click', stopAudio);
  </script>
</body>
</html>
```
