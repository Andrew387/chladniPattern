let particles = []; let num = 10000;
let m = 5; let n = 4; let threshold = 0.05;
let minMN = 1; let maxMN = 6;
let margin = 50; let w1, w2, h1, h2;
let scl = 1.2;

let ws = null;
let oscConnected = false;

const OSC_CONFIG = {
  websocketPort: 8080,
  serverAddress: 'localhost',
  reconnectDelay: 2000,
  maxReconnectAttempts: 10
};

let reconnectAttempts = 0;

const OSC_KEY_MAP = {
  '/eclipse': 'w',
  '/sun': 'd',
  '/moon': 'a',
  '/orbit': 's',
  '/next': 'ArrowRight',
  '/previous': 'ArrowLeft'
};

let oscButtonStates = {};

function initializeOSC() {
  try {
    ws = new WebSocket(`ws://${OSC_CONFIG.serverAddress}:${OSC_CONFIG.websocketPort}`);
    
    ws.onopen = function(event) {
      oscConnected = true;
      reconnectAttempts = 0;
    };
    
    ws.onmessage = function(event) {
      try {
        const data = JSON.parse(event.data);
        handleOSCMessage(data);
      } catch (error) {
        console.error('OSC message parse error:', error);
      }
    };
    
    ws.onclose = function(event) {
      oscConnected = false;
      
      if (reconnectAttempts < OSC_CONFIG.maxReconnectAttempts) {
        reconnectAttempts++;
        setTimeout(initializeOSC, OSC_CONFIG.reconnectDelay);
      }
    };
    
    ws.onerror = function(error) {
      console.error('WebSocket error:', error);
    };
    
  } catch (error) {
    console.error('WebSocket connection error:', error);
  }
}

function handleOSCMessage(message) {
  if (!message.address || !message.args || !Array.isArray(message.args)) {
    return;
  }
  
  const address = message.address;
  const value = message.args[0];
  
  if (!OSC_KEY_MAP.hasOwnProperty(address)) {
    return;
  }
  
  const mappedKey = OSC_KEY_MAP[address];
  
  if (value === 0) {
    if (oscButtonStates[address] === 1) {
      simulateKeyRelease(mappedKey);
      oscButtonStates[address] = 0;
    } else {
      simulateKeyPress(mappedKey);
      oscButtonStates[address] = 0;
    }
  } else if (value === 1) {
    if (oscButtonStates[address] !== 1) {
      simulateKeyPress(mappedKey);
    }
    oscButtonStates[address] = 1;
  }
}

function simulateKeyPress(key) {
  triggerSVGHighlight(key);
  
  let keyCode;
  if (key === 'ArrowLeft') {
    keyCode = LEFT_ARROW;
  } else if (key === 'ArrowRight') {
    keyCode = RIGHT_ARROW;
  } else {
    keyCode = key.toUpperCase().charCodeAt(0);
  }
  
  const originalKeyCode = window.keyCode;
  window.keyCode = keyCode;
  
  keyPressed();
  
  window.keyCode = originalKeyCode;
}

function simulateKeyRelease(key) {
  removeSVGHighlight(key);
  
  let keyCode;
  if (key === 'ArrowLeft') {
    keyCode = LEFT_ARROW;
  } else if (key === 'ArrowRight') {
    keyCode = RIGHT_ARROW;
  } else {
    keyCode = key.toUpperCase().charCodeAt(0);
  }
  
  const originalKeyCode = window.keyCode;
  window.keyCode = keyCode;
  
  keyReleased();
  
  window.keyCode = originalKeyCode;
}

function triggerSVGHighlight(key) {
  highlightSVG(key);
}

function removeSVGHighlight(key) {
  unhighlightSVG(key);
}

function getOSCStatus() {
  return {
    connected: oscConnected,
    readyState: ws ? ws.readyState : 'No WebSocket',
    reconnectAttempts: reconnectAttempts
  };
}

let sounds = {};

let disorganizeDuration = 2000;
let randomDuration = 600;
let reorganizeDuration = 150;

const RAPID_INTERACTION_CONFIG = {
  requiredPresses: 3,
  timeWindow: 500,
  maxHistorySize: 10
};

let interactionHistory = [];
let rapidInteractionTriggered = false;

function addInteraction(timestamp) {
  interactionHistory.push(timestamp);
  
  cleanupInteractionHistory(timestamp);
  
  if (interactionHistory.length > RAPID_INTERACTION_CONFIG.maxHistorySize) {
    interactionHistory = interactionHistory.slice(-RAPID_INTERACTION_CONFIG.maxHistorySize);
  }
}

function cleanupInteractionHistory(currentTime) {
  const cutoffTime = currentTime - RAPID_INTERACTION_CONFIG.timeWindow;
  interactionHistory = interactionHistory.filter(timestamp => timestamp > cutoffTime);
}

function checkRapidInteraction(currentTime) {
  cleanupInteractionHistory(currentTime);
  
  if (interactionHistory.length >= RAPID_INTERACTION_CONFIG.requiredPresses) {
    const oldestRelevantTime = interactionHistory[interactionHistory.length - RAPID_INTERACTION_CONFIG.requiredPresses];
    const timeSpan = currentTime - oldestRelevantTime;
    
    if (timeSpan <= RAPID_INTERACTION_CONFIG.timeWindow) {
      return true;
    }
  }
  
  return false;
}

function resetRapidInteraction() {
  rapidInteractionTriggered = false;
  interactionHistory = [];
}

let particleFadeDuration = 2000;
let particleTimeout = 2000;
let videoFadeDuration = 1000;

const videoSequence = [
  'Chapter_01/Chapter_01_P103.mp4',
  'Chapter_01/Chapter_01_P104.mp4', 
  'Chapter_01/Chapter_01_P120.mp4',
  'Chapter_01/Chapter_01_P280.mp4',
  'Chapter_02/Chapter_02_P205.mp4',
  'Chapter_02/Chapter_02_P215.mp4',
  'Chapter_02/Chapter_02_P220.mp4', 
  'Chapter_02/Chapter_02_P232.mp4',
  'Chapter_03/Chapter_03_P225.mp4',
  'Chapter_03/Chapter_03_P230.mp4',
  'Chapter_03/Chapter_03_P240.mp4',
  'Chapter_03/Chapter_03_P270.mp4',
  'Chapter_04/Chapter_04_P170.mp4',
  'Chapter_04/Chapter_04_P237.mp4',
  'Chapter_04/Chapter_04_P238.mp4',
  'Chapter_04/Chapter_04_P239.mp4'
];

let videoElement = null;
let p5VideoElement = null;
let currentVideoIndex = 0;
let videoOpacity = 1;
let targetVideoOpacity = 1;
let videoStarted = false;
let particleOpacity = 80;
let targetParticleOpacity = 80;
let lastKeyPressTime = 0;
let videoPausedTime = 0;

let videoDisplayWidth = 400;
let videoDisplayHeight = 250;

let particleState = "background";
let stateStartTime = 0;
let targetM = m;
let targetN = n;
let originalM = m;
let originalN = n;
let patternOrganized = false;

let keyPressStartTimes = {};

let keysPressed = new Set();

let midiAccess = null;
let midiOutput = null;

const midiNoteMap = {
  'w': 60,
  'a': 64,
  's': 67,
  'd': 69
};

const midiChannels = [1, 2];

const validKeys = ['w', 'a', 's', 'd'];

function preload() {
  sounds.w = loadSound('SoundsChopard/C.wav');
  sounds.a = loadSound('SoundsChopard/E.wav');  
  sounds.s = loadSound('SoundsChopard/G.wav');
  sounds.d = loadSound('SoundsChopard/E_top.wav');
  
  Object.values(sounds).forEach(sound => {
    if (sound) sound.setVolume(0.5);
  });
}

function setup() {
  createCanvas(900, 350);
  w1 = margin; w2 = width - margin;
  h1 = margin; h2 = height - margin;
  for (let i=0; i<num; i++) {
    particles.push(new Particle());
  }
  
  initializeMIDI();
  initializeOSC();
  
  videoElement = document.getElementById('slideshow-video');
  if (videoElement) {
    try {
      p5VideoElement = createVideo(videoSequence[currentVideoIndex]);
      p5VideoElement.hide();
      p5VideoElement.volume(0.7);
      
      p5VideoElement.onended(nextVideo);
    } catch (error) {
      console.error('Video element creation error:', error);
    }
    
    videoElement.addEventListener('ended', nextVideo);
    
    videoElement.src = videoSequence[currentVideoIndex];
  }
}

function draw() {
  background(0);
  
  let currentTimeMs = millis();
  let timeInState = currentTimeMs - stateStartTime;
  
  let keyHeldFor2Seconds = false;
  if (keysPressed.size > 0) {
    for (let key of keysPressed) {
      if (keyPressStartTimes[key] && (currentTimeMs - keyPressStartTimes[key] >= 2000)) {
        keyHeldFor2Seconds = true;
        break;
      }
    }
  }
  
  if (keyHeldFor2Seconds && particleState !== "visible") {
    pauseVideo();
    particleState = "visible";
    stateStartTime = currentTimeMs;
    generateNewPattern();
  }
  
  if (keysPressed.size === 0 && lastKeyPressTime > 0 && 
      (currentTimeMs - lastKeyPressTime >= particleTimeout) && 
      particleState === "visible") {
    particleState = "fading_out";
    stateStartTime = currentTimeMs;
    lastKeyPressTime = 0;
  }
  
  switch(particleState) {
    case "background":
      targetParticleOpacity = 80;
      targetVideoOpacity = 1;
      patternOrganized = false;
      break;
      
    case "organizing":
      targetParticleOpacity = 150;
      targetVideoOpacity = 0.8;
      patternOrganized = true;
      break;
      
    case "visible":
      targetParticleOpacity = 255;
      targetVideoOpacity = 0;
      patternOrganized = true;
      
      if (keysPressed.size > 0) {
        lastKeyPressTime = currentTimeMs;
      }
      break;
      
    case "fading_out":
      if (timeInState >= particleFadeDuration) {
        particleState = "background";
        stateStartTime = currentTimeMs;
        targetParticleOpacity = 80;
        targetVideoOpacity = 1;
        patternOrganized = false;
        
        resetRapidInteraction();
        
        resumeVideo();
      } else {
        let fadeOutProgress = min(1.0, timeInState / particleFadeDuration);
        fadeOutProgress = Math.pow(fadeOutProgress, 3);
        targetParticleOpacity = max(80, 255 * (1 - fadeOutProgress));
        
        targetVideoOpacity = min(1, fadeOutProgress);
      }
      break;
  }
  
  let particleLerpSpeed = 0.08;
  let videoLerpSpeed = 0.06;
  
  let oldParticleOpacity = particleOpacity;
  let oldVideoOpacity = videoOpacity;
  
  particleOpacity = lerp(particleOpacity, targetParticleOpacity, particleLerpSpeed);
  videoOpacity = lerp(videoOpacity, targetVideoOpacity, videoLerpSpeed);
  
  for (let i=0; i<particles.length; i++) {
    particles[i].update();
    particles[i].display();
  }
  
  if (videoOpacity > 0) {
    drawVideoToCanvas();
  }
}

function calculateVideoDisplaySize(videoElement) {
  let videoNaturalWidth, videoNaturalHeight;
  
  if (p5VideoElement && p5VideoElement.width && p5VideoElement.height) {
    videoNaturalWidth = p5VideoElement.width;
    videoNaturalHeight = p5VideoElement.height;
  } else if (videoElement && videoElement.videoWidth && videoElement.videoHeight) {
    videoNaturalWidth = videoElement.videoWidth;
    videoNaturalHeight = videoElement.videoHeight;
  } else {
    return { width: 400, height: 250 };
  }
  
  let videoAspectRatio = videoNaturalWidth / videoNaturalHeight;
  let canvasAspectRatio = width / height;
  
  let displayWidth, displayHeight;
  
  if (videoAspectRatio > canvasAspectRatio) {
    displayWidth = width * 0.5;
    displayHeight = displayWidth / videoAspectRatio;
  } else {
    displayHeight = height * 0.5;
    displayWidth = displayHeight * videoAspectRatio;
  }
  
  return { width: displayWidth, height: displayHeight };
}

function drawVideoToCanvas() {
  let videoToDraw = p5VideoElement || videoElement;
  
  if (videoToDraw) {
    let isReady = false;
    if (p5VideoElement) {
      isReady = true;
    } else if (videoElement && videoElement.readyState >= 2) {
      isReady = true;
    }
    
    if (isReady) {
      try {
        push();
        
        tint(255, videoOpacity * 255);
        
        let videoDimensions = calculateVideoDisplaySize(videoToDraw);
        videoDisplayWidth = videoDimensions.width;
        videoDisplayHeight = videoDimensions.height;
        
        let x = (width - videoDisplayWidth) / 2;
        let y = (height - videoDisplayHeight) / 2;
        
        image(videoToDraw, x, y, videoDisplayWidth, videoDisplayHeight);
        
        pop();
      } catch (error) {
        console.error('Video draw error:', error);
      }
    }
  }
}

function pauseVideo() {
  if (p5VideoElement) {
    p5VideoElement.pause();
  } else if (videoElement && !videoElement.paused) {
    videoPausedTime = videoElement.currentTime;
    videoElement.pause();
  }
}

function resumeVideo() {
  if (p5VideoElement) {
    p5VideoElement.play();
  } else if (videoElement && videoElement.paused) {
    videoElement.currentTime = videoPausedTime;
    videoElement.play().catch(err => {
      console.error('Video resume error:', err);
    });
  }
}

function nextVideo() {
  currentVideoIndex = (currentVideoIndex + 1) % videoSequence.length;
  
  if (p5VideoElement) {
    p5VideoElement.remove();
    
    p5VideoElement = createVideo(videoSequence[currentVideoIndex]);
    p5VideoElement.hide();
    p5VideoElement.volume(0.7);
    p5VideoElement.onended(nextVideo);
    
    if (videoStarted) {
      p5VideoElement.play();
    }
  }
  
  if (videoElement) {
    videoElement.src = videoSequence[currentVideoIndex];
    if (videoStarted) {
      videoElement.play();
    }
  }
}

function previousVideo() {
  currentVideoIndex = (currentVideoIndex - 1 + videoSequence.length) % videoSequence.length;
  
  if (p5VideoElement) {
    p5VideoElement.remove();
    
    p5VideoElement = createVideo(videoSequence[currentVideoIndex]);
    p5VideoElement.hide();
    p5VideoElement.volume(0.7);
    p5VideoElement.onended(nextVideo);
    
    if (videoStarted) {
      p5VideoElement.play();
    }
  }
  
  if (videoElement) {
    videoElement.src = videoSequence[currentVideoIndex];
    if (videoStarted) {
      videoElement.play();
    }
  }
}

function startVideoOnFirstInteraction() {
  if (!videoStarted) {
    videoStarted = true;
    
    if (p5VideoElement) {
      p5VideoElement.play();
    } else if (videoElement) {
      videoElement.play().catch(err => {
        console.error('Video start error:', err);
      });
    }
  }
}

function drawRapidInteractionDebug() {
  push();
  
  cleanupInteractionHistory(millis());
  
  fill(0, 150);
  stroke(255);
  strokeWeight(1);
  rect(10, 10, 200, 80);
  
  fill(255);
  textSize(14);
  textAlign(LEFT, TOP);
  text("Rapid Interaction Debug", 15, 20);
  
  fill(255);
  textSize(12);
  text(`Interactions: ${interactionHistory.length}/${RAPID_INTERACTION_CONFIG.requiredPresses}`, 15, 40);
  
  const currentTime = millis();
  const windowStart = currentTime - RAPID_INTERACTION_CONFIG.timeWindow;
  
  stroke(100);
  strokeWeight(2);
  line(15, 65, 190, 65);
  
  stroke(255, 100);
  strokeWeight(4);
  line(160, 65, 190, 65);
  
  if (interactionHistory.length > 0) {
    interactionHistory.forEach((timestamp, index) => {
      const relativeTime = timestamp - windowStart;
      const x = map(relativeTime, 0, RAPID_INTERACTION_CONFIG.timeWindow, 15, 190);
      
      fill(255, 200, 0);
      noStroke();
      circle(x, 65, 6);
      
      if (index >= interactionHistory.length - 3) {
        fill(255, 200, 0);
        textSize(10);
        textAlign(CENTER, BOTTOM);
        text(`${index + 1}`, x, 60);
      }
    });
  }
  
  if (interactionHistory.length >= RAPID_INTERACTION_CONFIG.requiredPresses) {
    fill(0, 255, 0);
    textSize(11);
    textAlign(LEFT, TOP);
    text("READY TO TRIGGER!", 15, 75);
  } else {
    fill(255, 100);
    textSize(11);
    textAlign(LEFT, TOP);
    text(`Need ${RAPID_INTERACTION_CONFIG.requiredPresses - interactionHistory.length} more`, 15, 75);
  }
  
  pop();
}

function chladni (x, y) {
  let L = 1;
  return cos(n * PI * x / L) * cos(m * PI * y / L) - 
         cos(m * PI * x / L) * cos(n * PI * y / L);
}

function generateNewPattern() {
  let newM = floor(random(minMN, maxMN));
  let newN = floor(random(minMN, maxMN));
  
  if (newM === newN) {
    newM = floor(random(minMN, maxMN));
  }
  
  m = newM;
  n = newN;
}

function mousePressed() {
  if (particleState === "organizing" || particleState === "visible") {
    generateNewPattern();
  }
}

function highlightSVG(key) {
  const container = document.querySelector(`[data-key="${key}"]`);
  if (container) {
    container.classList.add('active');
  }
}

function unhighlightSVG(key) {
  const container = document.querySelector(`[data-key="${key}"]`);
  if (container) {
    container.classList.remove('active');
  }
}

function playSound(key) {
  if (sounds[key] && sounds[key].isLoaded()) {
    if (sounds[key].isPlaying()) {
      sounds[key].stop();
    }
    sounds[key].play();
  }
}

function stopSound(key) {
  if (sounds[key] && sounds[key].isPlaying()) {
    sounds[key].stop();
  }
}

function keyPressed() {
  let key = keyCode === 32 ? ' ' : String.fromCharCode(keyCode).toLowerCase();
  
  if (!videoStarted) {
    startVideoOnFirstInteraction();
  }
  
  if (keyCode === LEFT_ARROW) {
    highlightSVG('ArrowLeft');
    previousVideo();
    return;
  }
  
  if (keyCode === RIGHT_ARROW) {
    highlightSVG('ArrowRight');
    nextVideo();
    return;
  }
  
  if (validKeys.includes(key)) {
    const currentTime = millis();
    addInteraction(currentTime);
    
    highlightSVG(key);
    
    if (!keysPressed.has(key)) {
      keysPressed.add(key);
      keyPressStartTimes[key] = millis();
      lastKeyPressTime = millis();
      
      const shouldTriggerRapidInteraction = checkRapidInteraction(currentTime);
      
      if (particleState === "background" && shouldTriggerRapidInteraction && !rapidInteractionTriggered) {
        rapidInteractionTriggered = true;
        
        pauseVideo();
        particleState = "visible";
        stateStartTime = millis();
        generateNewPattern();
      } else if (particleState === "background") {
        particleState = "organizing";
        stateStartTime = millis();
        generateNewPattern();
      } else if (particleState === "organizing" || particleState === "visible") {
        generateNewPattern();
      }
      
      sendMIDINoteOn(key);
      
      playSound(key);
      
      if (particleState === "visible" || particleState === "fading_in") {
        generateNewPattern();
      }
    }
  }
}

function keyReleased() {
  let key = keyCode === 32 ? ' ' : String.fromCharCode(keyCode).toLowerCase();
  
  if (keyCode === LEFT_ARROW) {
    unhighlightSVG('ArrowLeft');
    return;
  }
  
  if (keyCode === RIGHT_ARROW) {
    unhighlightSVG('ArrowRight');
    return;
  }
  
  if (validKeys.includes(key)) {
    unhighlightSVG(key);
    
    sendMIDINoteOff(key);
    
    stopSound(key);
    
    keysPressed.delete(key);
    
    delete keyPressStartTimes[key];
    
    if (keysPressed.size === 0) {
      
      if (particleState === "organizing") {
        particleState = "background";
        stateStartTime = millis();
        patternOrganized = false;
      } else if (particleState === "visible") {
        lastKeyPressTime = millis();
      }
    } else {
      if (particleState === "organizing" || particleState === "visible") {
        lastKeyPressTime = millis();
      }
    }
  }
}

async function initializeMIDI() {
  try {
    if (navigator.requestMIDIAccess) {
      midiAccess = await navigator.requestMIDIAccess();
      
      const outputs = Array.from(midiAccess.outputs.values());
      if (outputs.length > 0) {
        midiOutput = outputs[0];
      }
      
      midiAccess.onstatechange = onMIDIStateChange;
    }
  } catch (error) {
    console.error('MIDI init error:', error);
  }
}

function onMIDIStateChange(event) {
  if (!midiOutput || midiOutput.state !== 'connected') {
    const outputs = Array.from(midiAccess.outputs.values());
    const connectedOutput = outputs.find(output => output.state === 'connected');
    if (connectedOutput) {
      midiOutput = connectedOutput;
    }
  }
}

function sendMIDINoteOn(key, velocity = 64) {
  if (midiOutput && midiNoteMap[key]) {
    const note = midiNoteMap[key];
    
    midiChannels.forEach(channelNum => {
      const channel = channelNum - 1;
      
      const noteOnMessage = [144 + channel, note, velocity];
      midiOutput.send(noteOnMessage);
    });
  }
}

function sendMIDINoteOff(key, velocity = 64) {
  if (midiOutput && midiNoteMap[key]) {
    const note = midiNoteMap[key];
    
    midiChannels.forEach(channelNum => {
      const channel = channelNum - 1;
      
      const noteOffMessage = [128 + channel, note, velocity];
      midiOutput.send(noteOffMessage);
    });
  }
}
