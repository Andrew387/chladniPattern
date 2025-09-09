/*
----- Coding Tutorial by Patt Vira ----- 
Name: Chladni Patterns (Particles)
Video Tutorial: https://youtu.be/J-siGcsK2k8

Connect with Patt: @pattvira
https://www.pattvira.com/
----------------------------------------
*/

let particles = []; let num = 8000;
let m = 5; let n = 4; let threshold = 0.05;
let minMN = 1; let maxMN = 6;
let changePattern = true;
let margin = 50; let w1, w2, h1, h2;
let scl = 1;

// ===== TIMING CONTROL VARIABLES =====
// These control the duration of each phase (in milliseconds)
let disorganizeDuration = 2000;    // How long particles disorganize (chaotic movement)
let randomDuration = 600;         // How long particles move randomly  
let reorganizeDuration = 200;     // How long particles take to settle into pattern

// State management
let particleState = "organized";   // "disorganizing", "random", "reorganizing", "organized"
let stateStartTime = 0;           // When current state began
let targetM = m;                  // Target pattern values
let targetN = n;
let originalM = m;                // Original pattern values before disorganization
let originalN = n;

// ===== SOUND SYSTEM =====
let sounds = {};
let keysPressed = new Set(); // Track which keys are currently pressed
let currentCombination = null; // Track current playing combination

// Sound mappings for wasd keys
const soundMap = {
  'w': 'C',
  'a': 'E', 
  's': 'G',
  'd': 'E_top'
};

// ===== MIDI SYSTEM =====
let midiAccess = null;
let midiOutput = null;

// MIDI note mappings for wasd keys (Middle C = 60)
const midiNoteMap = {
  'w': 60,  // C4 (Middle C)
  'a': 64,  // E4
  's': 67,  // G4  
  'd': 76   // E5 (E_top - octave higher)
};

// MIDI channels to send each key to (all keys trigger all channels)
const midiChannels = [1, 2]; // Add more channels as needed for more instruments

// Combination mappings - when multiple keys are pressed
const combinationMap = {
  'C+E': ['w', 'a'],
  'C+G': ['w', 's'], 
  'E_top+C': ['w', 'd'],
  'G+E': ['a', 's'],
  'E+E_top': ['a', 'd'],
  'E_top+G': ['d', 's']
};

function preload() {
  // Load all individual sounds
  for (let key in soundMap) {
    let soundName = soundMap[key];
    sounds[soundName] = loadSound(`SoundsChopard/${soundName}.wav`);
  }
  
  // Load all combination sounds
  for (let combo in combinationMap) {
    sounds[combo] = loadSound(`SoundsChopard/${combo}.wav`);
  }
}

function setup() {
  createCanvas(600, 600);
  w1 = margin; w2 = width - margin;
  h1 = margin; h2 = height - margin;
  for (let i=0; i<num; i++) {
    particles.push(new Particle());
  }
  
  // Initialize MIDI
  initializeMIDI();
}

function draw() {
  background(0);
  
  // Handle state transitions based on timing
  let currentTimeMs = millis();
  let timeInState = currentTimeMs - stateStartTime;
  
  switch(particleState) {
    case "disorganizing":
      // Check if no keys are held - if so, revert to original pattern
      if (keysPressed.size === 0) {
        targetM = originalM;
        targetN = originalN;
        particleState = "reorganizing";
        stateStartTime = currentTimeMs;
      } else if (timeInState >= disorganizeDuration) {
        particleState = "random";
        stateStartTime = currentTimeMs;
      }
      break;
      
    case "random":
      // Stay in random state while keys are held
      // Only transition to reorganizing when keys are released (handled in keyReleased)
      break;
      
    case "reorganizing":
      if (timeInState >= reorganizeDuration) {
        particleState = "organized";
        stateStartTime = currentTimeMs;
      }
      break;
  }
  
  if (changePattern) {
    startPatternChange();
  }
  
  for (let i=0; i<particles.length; i++) {
    particles[i].update();
    particles[i].display();
  }
}

function chladni (x, y) {
  let L = 1;
  return cos(n * PI * x / L) * cos(m * PI * y / L) - 
         cos(m * PI * x / L) * cos(n * PI * y / L);
}

function startPatternChange() {
  // Store the current pattern as the original before changing
  originalM = m;
  originalN = n;
  
  // Generate new target pattern values
  targetM = floor(random(minMN, maxMN));
  targetN = floor(random(minMN, maxMN));
  
  if (targetM === targetN) {
    targetM = floor(random(minMN, maxMN));
  }
  
  // Start the disorganization phase
  particleState = "disorganizing";
  stateStartTime = millis();
  changePattern = false;
  
  // Don't immediately give particles chaotic velocities
  // Let them gradually build up chaos in the update loop
}

function mousePressed() {
  // Only allow pattern change if currently organized
  if (particleState === "organized") {
    changePattern = true;
  }
}

// ===== SOUND SYSTEM FUNCTIONS =====

// Add control interface functions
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

function findCurrentCombination() {
  // Check if current pressed keys match any combination
  for (let combo in combinationMap) {
    let requiredKeys = combinationMap[combo];
    if (requiredKeys.length === keysPressed.size) {
      let matches = true;
      for (let key of requiredKeys) {
        if (!keysPressed.has(key)) {
          matches = false;
          break;
        }
      }
      if (matches) {
        return combo;
      }
    }
  }
  return null;
}

function playNewSounds(newKeys) {
  // Play sounds only for newly pressed keys
  for (let key of newKeys) {
    if (soundMap[key] && sounds[soundMap[key]]) {
      sounds[soundMap[key]].play();
    }
  }
  
  // Check if we have a new combination and play it
  let combination = findCurrentCombination();
  if (combination && sounds[combination] && combination !== currentCombination) {
    currentCombination = combination;
    sounds[combination].play();
  } else if (!combination) {
    currentCombination = null;
  }
}

function keyPressed() {
  let key = keyCode === 32 ? ' ' : String.fromCharCode(keyCode).toLowerCase();
  
  // Only handle wasd keys
  if (soundMap[key]) {
    // Highlight the corresponding SVG
    highlightSVG(key);
    
    // Trigger pattern reorganization on any wasd key press
    if (particleState === "organized") {
      changePattern = true;
    }
    
    // Add key to pressed set if not already there
    if (!keysPressed.has(key)) {
      keysPressed.add(key);
      // Send MIDI note on for newly pressed key
      sendMIDINoteOn(key);
      // Play sound for this newly pressed key
      playNewSounds([key]);
    }
  }
}

function keyReleased() {
  let key = keyCode === 32 ? ' ' : String.fromCharCode(keyCode).toLowerCase();
  
  // Only handle wasd keys
  if (soundMap[key]) {
    // Remove highlight from the corresponding SVG
    unhighlightSVG(key);
    
    // Send MIDI note off
    sendMIDINoteOff(key);
    
    // Remove key from pressed set
    keysPressed.delete(key);
    
    // Reset combination tracking when keys are released
    if (keysPressed.size === 0) {
      currentCombination = null;
      
      // If we're in random state and no keys are held, start reorganizing
      if (particleState === "random") {
        particleState = "reorganizing";
        stateStartTime = millis();
        // Set the new pattern values
        m = targetM;
        n = targetN;
      }
    }
  }
}

// ===== MIDI SYSTEM FUNCTIONS =====

async function initializeMIDI() {
  try {
    if (navigator.requestMIDIAccess) {
      midiAccess = await navigator.requestMIDIAccess();
      console.log('MIDI access granted');
      
      // Get the first available MIDI output
      const outputs = Array.from(midiAccess.outputs.values());
      if (outputs.length > 0) {
        midiOutput = outputs[0];
        console.log('MIDI output connected:', midiOutput.name);
      } else {
        console.log('No MIDI outputs available - you may need to create a virtual MIDI port');
      }
      
      // Listen for MIDI device changes
      midiAccess.onstatechange = onMIDIStateChange;
    } else {
      console.log('Web MIDI API not supported in this browser');
    }
  } catch (error) {
    console.error('Failed to initialize MIDI:', error);
  }
}

function onMIDIStateChange(event) {
  console.log('MIDI device state changed:', event.port.name, event.port.state);
  
  // Try to reconnect to an output if we lost connection
  if (!midiOutput || midiOutput.state !== 'connected') {
    const outputs = Array.from(midiAccess.outputs.values());
    const connectedOutput = outputs.find(output => output.state === 'connected');
    if (connectedOutput) {
      midiOutput = connectedOutput;
      console.log('MIDI output reconnected:', midiOutput.name);
    }
  }
}

function sendMIDINoteOn(key, velocity = 64) {
  if (midiOutput && midiNoteMap[key]) {
    const note = midiNoteMap[key];
    
    // Send MIDI note to all configured channels
    midiChannels.forEach(channelNum => {
      const channel = channelNum - 1; // Convert to 0-indexed for MIDI message
      
      // MIDI Note On message: [144 + channel, note, velocity]
      const noteOnMessage = [144 + channel, note, velocity];
      midiOutput.send(noteOnMessage);
      
      console.log(`MIDI Note On: ${key} -> Note ${note}, Channel ${channelNum}, Velocity ${velocity}`);
    });
  }
}

function sendMIDINoteOff(key, velocity = 64) {
  if (midiOutput && midiNoteMap[key]) {
    const note = midiNoteMap[key];
    
    // Send MIDI note off to all configured channels
    midiChannels.forEach(channelNum => {
      const channel = channelNum - 1; // Convert to 0-indexed for MIDI message
      
      // MIDI Note Off message: [128 + channel, note, velocity]
      const noteOffMessage = [128 + channel, note, velocity];
      midiOutput.send(noteOffMessage);
      
      console.log(`MIDI Note Off: ${key} -> Note ${note}, Channel ${channelNum}`);
    });
  }
}
