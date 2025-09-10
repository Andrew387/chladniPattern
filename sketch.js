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
let margin = 50; let w1, w2, h1, h2;
let scl = 1;

// ===== TIMING CONTROL VARIABLES =====
// These control the duration of each phase (in milliseconds)
let disorganizeDuration = 2000;    // How long particles disorganize (chaotic movement)
let randomDuration = 600;         // How long particles move randomly  
let reorganizeDuration = 150;     // How long particles take to settle into pattern (reduced for quicker changes)

// ===== SLIDESHOW SYSTEM =====
let slideshowDuration = 44000;    // Total duration for one complete cycle (12 seconds - 3 seconds per key)
let sentenceDuration = 1000;      // Duration each sentence displays (1 second)
let fadeInDuration = 300;         // Fade in duration for sentences
let fadeOutDuration = 300;        // Fade out duration for sentences
let particleFadeDuration = 2000;  // How long particles take to fade out/in (much slower, more gradual)
let particleTimeout = 2000;       // Time to wait before returning to slideshow (2 seconds)

// Slideshow state - NOW RUNS CONTINUOUSLY BY DEFAULT
let slideshowState = "showing";   // "fading_out", "showing", "fading_in", "particles"
let slideshowStartTime = 0;
let currentSentenceIndex = 0;
let currentSlideshowKey = 'w';    // Start with first key
let particleOpacity = 0;          // Start with particles hidden
let lastKeyPressTime = 0;         // Track when keys were last pressed
let slideshowPauseTime = 0;       // Track where slideshow was paused
let slideshowKeys = ['w', 'a', 's', 'd']; // Order of slideshow progression
let currentKeyIndex = 0;          // Which key's slideshow we're currently showing

// Text content for each key - Watch building process
const slideshowTexts = {
  'w': [
    "Video 1 of chapter 1",
    "Video 2 of chapter 1", 
    "Video 3 of chapter 1",
    "Video 4 of chapter 1",
  ],
  'a': [
    "Video 1 of chapter 2",
    "Video 2 of chapter 2",
    "Video 3 of chapter 2",
    "Video 4 of chapter 2",
  ],
  's': [
    "Video 1 of chapter 3",
    "Video 2 of chapter 3",
    "Video 3 of chapter 3",
    "Video 4 of chapter 3",
  ],
  'd': [
    "Video 1 of chapter 4",
    "Video 2 of chapter 4",
    "Video 3 of chapter 4",
    "Video 4 of chapter 4",
  ]
};

// State management
let particleState = "hidden";     // "hidden", "fading_in", "visible", "fading_out"
let stateStartTime = 0;           // When current state began
let targetM = m;                  // Target pattern values
let targetN = n;
let originalM = m;                // Original pattern values before disorganization
let originalN = n;

// Key press timing
let keyPressStartTimes = {};      // Track when each key was first pressed

// ===== SOUND SYSTEM =====
let sounds = {};
let keysPressed = new Set(); // Track which keys are currently pressed
let autoTriggeredKeys = new Set(); // Track automatically triggered keys for minor chords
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
  'd': 69   // A4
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

// ===== MINOR CHORD AUTO-COMPLETION SYSTEM =====
// When exactly two keys are pressed simultaneously, this system automatically 
// triggers a third key to complete a minor chord. The third note is also 
// adjusted via MIDI to create proper minor chord intervals.
//
// How it works:
// 1. User presses two keys (e.g., W + A for C + E)
// 2. System automatically triggers the third key (S for G)
// 3. The middle note (E) is flattened to Eb via MIDI (64 -> 63)
// 4. Result: C minor chord (C + Eb + G)
//
// Minor chord auto-completion mappings
const minorChordCompletions = {
  // C minor chord (C-Eb-G): C + G -> auto-trigger Eb (we'll use E flat, approximated as D# which we'll map to a new key)
  // For now, using existing notes to create the closest minor chord approximations:
  
  // C + E -> auto-trigger something to make it minor (we could add Bb or use G)
  'w,a': 's', // C + E -> auto-trigger G (creates C major, but we'll modify the E to Eb in MIDI)
  
  // C + G -> auto-trigger Eb (we'll use a modified E)  
  'w,s': 'a', // C + G -> auto-trigger E (we'll flatten it to Eb in MIDI)
  
  // E + G -> auto-trigger C
  'a,s': 'w', // E + G -> auto-trigger C (creates Em chord when E is root)
  
  // For other combinations, we'll create logical minor chord completions
  'w,d': 'a', // C + E_top -> auto-trigger E (octave spacing)
  'a,d': 's', // E + E_top -> auto-trigger G 
  's,d': 'a'  // G + E_top -> auto-trigger E
};

// MIDI note adjustments for minor chords (flatten the third)
const minorChordAdjustments = {
  'w,a': { 'a': 63 }, // When C+E, flatten E to Eb (64 -> 63)
  'w,s': { 'a': 63 }, // When C+G+auto-E, flatten the auto-triggered E to Eb
  'a,s': { 'a': 63 }, // When E+G, flatten E to Eb for Em chord
  'w,d': { 'a': 63 }, // When C+E_top, flatten auto-triggered E to Eb
  'a,d': { 'a': 63 }, // When E+E_top, flatten E to Eb
  's,d': { 'a': 63 }  // When G+E_top, flatten auto-triggered E to Eb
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
  
  // Start the slideshow immediately
  slideshowStartTime = millis();
  slideshowState = "showing";
}

function draw() {
  background(0);
  
  // Handle state transitions based on timing
  let currentTimeMs = millis();
  let timeInState = currentTimeMs - stateStartTime;
  
  // Check if we should return to slideshow after 2 seconds of no key presses
  if (keysPressed.size === 0 && lastKeyPressTime > 0 && 
      (currentTimeMs - lastKeyPressTime >= particleTimeout) && 
      particleState === "visible") {
    // Start fading out particles to return to slideshow
    particleState = "fading_out";
    stateStartTime = currentTimeMs;
    lastKeyPressTime = 0; // Reset the timer
  }
  
  switch(particleState) {
    case "hidden":
      // Particles are hidden, show continuous slideshow
      handleContinuousSlideshow(currentTimeMs);
      break;
      
    case "fading_in":
      // Fade in particles while pausing slideshow
      let fadeInProgress = timeInState / particleFadeDuration;
      // Apply easing for smoother transition (ease-out)
      fadeInProgress = 1 - Math.pow(1 - fadeInProgress, 3);
      particleOpacity = min(255, 255 * fadeInProgress);
      
      if (timeInState >= particleFadeDuration) {
        particleState = "visible";
        stateStartTime = currentTimeMs;
        particleOpacity = 255; // Ensure full opacity
      }
      
      // Draw fading particles
      for (let i=0; i<particles.length; i++) {
        particles[i].update();
        particles[i].display();
      }
      break;
      
    case "visible":
      // Particles are visible, slideshow is paused
      // Update last key press time if keys are still being pressed
      if (keysPressed.size > 0) {
        lastKeyPressTime = currentTimeMs;
      }
      
      // Draw particles
      for (let i=0; i<particles.length; i++) {
        particles[i].update();
        particles[i].display();
      }
      break;
      
    case "fading_out":
      // Fade out particles to return to slideshow
      let fadeOutProgress = timeInState / particleFadeDuration;
      // Apply easing for smoother transition (ease-in)
      fadeOutProgress = Math.pow(fadeOutProgress, 3);
      particleOpacity = max(0, 255 * (1 - fadeOutProgress));
      
      if (timeInState >= particleFadeDuration) {
        particleState = "hidden";
        stateStartTime = currentTimeMs;
        particleOpacity = 0;
        
        // Resume slideshow from where it was paused
        resumeSlideshow(currentTimeMs);
      }
      
      // Draw fading particles
      for (let i=0; i<particles.length; i++) {
        particles[i].update();
        particles[i].display();
      }
      break;
  }
}

function handleContinuousSlideshow(currentTimeMs) {
  let totalElapsedTime = currentTimeMs - slideshowStartTime;
  
  // Calculate total slide progression across all chapters
  let totalSlideProgress = totalElapsedTime / sentenceDuration;
  let totalSlideIndex = floor(totalSlideProgress);
  
  // Calculate total number of slides across all chapters
  let totalSlides = 0;
  for (let key of slideshowKeys) {
    totalSlides += slideshowTexts[key].length;
  }
  
  // Loop through all slides once, then restart from beginning
  totalSlideIndex = totalSlideIndex % totalSlides;
  
  // Find which chapter and slide within that chapter
  let slideCount = 0;
  for (let i = 0; i < slideshowKeys.length; i++) {
    let keySlideCount = slideshowTexts[slideshowKeys[i]].length;
    if (totalSlideIndex < slideCount + keySlideCount) {
      currentKeyIndex = i;
      currentSlideshowKey = slideshowKeys[i];
      currentSentenceIndex = totalSlideIndex - slideCount;
      break;
    }
    slideCount += keySlideCount;
  }
  
  // Render the slideshow
  renderSlideshow();
}

function pauseSlideshow(currentTimeMs) {
  // Calculate and store how much time has elapsed in the current slideshow
  slideshowPauseTime = currentTimeMs - slideshowStartTime;
  console.log("Slideshow paused at:", slideshowPauseTime, "ms");
}

function resumeSlideshow(currentTimeMs) {
  // Resume slideshow from where it was paused
  slideshowStartTime = currentTimeMs - slideshowPauseTime;
  console.log("Slideshow resumed from:", slideshowPauseTime, "ms");
}

function renderSlideshow() {
  // Black background
  background(0);
  
  // Get current sentence
  if (currentSlideshowKey && slideshowTexts[currentSlideshowKey]) {
    let sentences = slideshowTexts[currentSlideshowKey];
    let sentenceIndex = min(currentSentenceIndex, sentences.length - 1);
    let currentSentence = sentences[sentenceIndex];
    
    // Calculate fade for text based on sentence timing
    let totalElapsedTime = millis() - slideshowStartTime;
    let keyDuration = slideshowDuration / slideshowKeys.length;
    let timeInCurrentKey = totalElapsedTime % keyDuration;
    let timeInCurrentSentence = timeInCurrentKey % sentenceDuration;
    let textAlpha = 255;
    
    // Fade in/out for each sentence
    if (timeInCurrentSentence < fadeInDuration) {
      textAlpha = map(timeInCurrentSentence, 0, fadeInDuration, 0, 255);
    } else if (timeInCurrentSentence > sentenceDuration - fadeOutDuration) {
      textAlpha = map(timeInCurrentSentence, sentenceDuration - fadeOutDuration, sentenceDuration, 255, 0);
    }
    
    // Draw text
    fill(255, textAlpha);
    textAlign(CENTER, CENTER);
    textSize(24);
    text(currentSentence, width/2, height/2);
  }
}

function chladni (x, y) {
  let L = 1;
  return cos(n * PI * x / L) * cos(m * PI * y / L) - 
         cos(m * PI * x / L) * cos(n * PI * y / L);
}



function generateNewPattern() {
  // Generate new pattern values immediately
  let newM = floor(random(minMN, maxMN));
  let newN = floor(random(minMN, maxMN));
  
  if (newM === newN) {
    newM = floor(random(minMN, maxMN));
  }
  
  // Apply the new pattern immediately
  m = newM;
  n = newN;
}

function mousePressed() {
  // Only allow pattern change if particles are visible
  if (particleState === "visible") {
    generateNewPattern();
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

function checkForMinorChordCompletion(pressedKeys) {
  // Only trigger auto-completion when exactly 2 keys are pressed
  if (pressedKeys.size === 2) {
    let keyArray = Array.from(pressedKeys).sort();
    let keyCombo = keyArray.join(',');
    
    if (minorChordCompletions[keyCombo]) {
      let thirdKey = minorChordCompletions[keyCombo];
      
      // Only auto-trigger if the third key isn't already pressed
      if (!pressedKeys.has(thirdKey) && !autoTriggeredKeys.has(thirdKey)) {
        autoTriggeredKeys.add(thirdKey);
        
        // Highlight the auto-triggered key
        highlightSVG(thirdKey);
        
        // Send MIDI note on for auto-triggered key (with possible adjustment for minor chord)
        sendMIDINoteOnWithAdjustment(thirdKey, keyCombo);
        
        // Play sound for auto-triggered key
        if (soundMap[thirdKey] && sounds[soundMap[thirdKey]]) {
          sounds[soundMap[thirdKey]].play();
        }
        
        console.log(`Auto-triggered ${thirdKey} to complete minor chord for keys: ${keyArray.join('+')}`);
        return thirdKey;
      }
    }
  }
  return null;
}

function clearAutoTriggeredKeys() {
  // Clear all auto-triggered keys
  for (let key of autoTriggeredKeys) {
    unhighlightSVG(key);
    sendMIDINoteOff(key);
  }
  autoTriggeredKeys.clear();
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
    
    // Add key to pressed set if not already there
    if (!keysPressed.has(key)) {
      // Clear any existing auto-triggered keys when a new key is pressed
      clearAutoTriggeredKeys();
      
      keysPressed.add(key);
      keyPressStartTimes[key] = millis(); // Record the start time of the key press
      lastKeyPressTime = millis(); // Update last key press time
      
      // If this is the first key press and we're showing slideshow, pause it and start particles
      if (keysPressed.size === 1 && particleState === "hidden") {
        pauseSlideshow(millis());
        particleState = "fading_in";
        stateStartTime = millis();
        generateNewPattern(); // Generate a new pattern for the particles
      }
      
      // Check if this key press should trigger a minor chord completion
      let keyCombo = null;
      if (keysPressed.size === 2) {
        let keyArray = Array.from(keysPressed).sort();
        keyCombo = keyArray.join(',');
        
        // Send MIDI note with possible adjustment for existing keys in minor chord
        if (minorChordAdjustments[keyCombo] && minorChordAdjustments[keyCombo][key]) {
          sendMIDINoteOnWithAdjustment(key, keyCombo);
        } else {
          sendMIDINoteOn(key);
        }
      } else {
        sendMIDINoteOn(key);
      }
      
      // Play sound for this newly pressed key
      playNewSounds([key]);
      
      // Check for minor chord auto-completion after adding the new key
      checkForMinorChordCompletion(keysPressed);
      
      // Trigger pattern change on any key press when particles are visible
      if (particleState === "visible" || particleState === "fading_in") {
        generateNewPattern();
      }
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
    
    // Clean up timing tracking
    delete keyPressStartTimes[key];
    
    // Clear auto-triggered keys when keys are released
    clearAutoTriggeredKeys();
    
    // Reset combination tracking when keys are released
    if (keysPressed.size === 0) {
      currentCombination = null;
      lastKeyPressTime = millis(); // Start the 2-second timer
    } else {
      // If there are still keys pressed, check for new minor chord completion
      checkForMinorChordCompletion(keysPressed);
      lastKeyPressTime = millis(); // Update last key press time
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

function sendMIDINoteOnWithAdjustment(key, keyCombo, velocity = 64) {
  if (midiOutput && midiNoteMap[key]) {
    let note = midiNoteMap[key];
    
    // Check if we need to adjust the note for minor chord
    if (minorChordAdjustments[keyCombo] && minorChordAdjustments[keyCombo][key]) {
      note = minorChordAdjustments[keyCombo][key];
      console.log(`Adjusting note for minor chord: ${key} -> ${note} (was ${midiNoteMap[key]})`);
    }
    
    // Send MIDI note to all configured channels
    midiChannels.forEach(channelNum => {
      const channel = channelNum - 1; // Convert to 0-indexed for MIDI message
      
      // MIDI Note On message: [144 + channel, note, velocity]
      const noteOnMessage = [144 + channel, note, velocity];
      midiOutput.send(noteOnMessage);
      
      console.log(`MIDI Note On (Minor Chord): ${key} -> Note ${note}, Channel ${channelNum}, Velocity ${velocity}`);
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
