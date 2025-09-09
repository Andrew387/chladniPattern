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
let slideshowDuration = 3000;     // Total duration for slideshow (3 seconds)
let sentenceDuration = 1000;      // Duration each sentence displays (1 second)
let fadeInDuration = 300;         // Fade in duration for sentences
let fadeOutDuration = 300;        // Fade out duration for sentences
let particleFadeDuration = 500;   // How long particles take to fade out/in

// Slideshow state
let slideshowState = "none";      // "fading_out", "showing", "fading_in", "none"
let slideshowStartTime = 0;
let currentSentenceIndex = 0;
let currentSlideshowKey = null;
let particleOpacity = 255;

// Text content for each key
const slideshowTexts = {
  'w': [
    "The cosmic winds carry ancient melodies",
    "Through stellar nurseries where stars are born", 
    "Each note a world waiting to be discovered"
  ],
  'a': [
    "In the depths of space-time",
    "Harmonies bend reality itself",
    "Creating bridges between dimensions"
  ],
  's': [
    "Gravitational waves sing their eternal song",
    "Pulsing through the fabric of existence",
    "A rhythm older than time itself"
  ],
  'd': [
    "At the edge of known space",
    "New frequencies emerge from the void",
    "Calling us toward infinite possibilities"
  ]
};

// State management
let particleState = "organized";   // "disorganizing", "random", "reorganizing", "organized"
let stateStartTime = 0;           // When current state began
let targetM = m;                  // Target pattern values
let targetN = n;
let originalM = m;                // Original pattern values before disorganization
let originalN = n;

// Key press timing for distinguishing press vs hold
let keyPressStartTimes = {};      // Track when each key was first pressed
let quickChangeThreshold = 100;   // Time in ms to consider a "quick press"
let holdThreshold = 300;          // Time in ms before key hold triggers randomness
let keysSlideshowTriggered = new Set(); // Track which keys have already triggered slideshow in current hold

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
      // Check if keys have been held long enough total to trigger slideshow
      if (keysPressed.size > 0) {
        let shouldTriggerSlideshow = false;
        let triggerKey = null;
        for (let key of keysPressed) {
          if (keyPressStartTimes[key] && 
              (currentTimeMs - keyPressStartTimes[key] >= disorganizeDuration) &&
              !keysSlideshowTriggered.has(key)) {
            shouldTriggerSlideshow = true;
            triggerKey = key;
            console.log("SLIDESHOW TRIGGERED! Key", key, "held for", currentTimeMs - keyPressStartTimes[key], "ms");
            break;
          }
        }
        
        if (shouldTriggerSlideshow) {
          // Mark this key as having triggered a slideshow
          keysSlideshowTriggered.add(triggerKey);
          
          // Start slideshow mode
          slideshowState = "fading_out";
          slideshowStartTime = currentTimeMs;
          currentSentenceIndex = 0;
          // Get the first pressed key for the slideshow
          currentSlideshowKey = triggerKey;
          // Turn off all MIDI notes
          for (let key of keysPressed) {
            sendMIDINoteOff(key);
          }
          particleState = "slideshow";
          stateStartTime = currentTimeMs;
        }
      }
      // Check if no keys are held - if so, revert to original pattern
      else if (keysPressed.size === 0) {
        targetM = originalM;
        targetN = originalN;
        particleState = "reorganizing";
        stateStartTime = currentTimeMs;
      }
      // Stay in disorganizing state while keys are held (don't transition to random early)
      break;
      
    case "reorganizing":
      // Check if keys are held during reorganization - go to disorganizing state
      if (keysPressed.size > 0) {
        // Check if any key has been held long enough to trigger disorganization
        let shouldGoDisorganizing = false;
        for (let key of keysPressed) {
          if (keyPressStartTimes[key] && (currentTimeMs - keyPressStartTimes[key] > holdThreshold)) {
            shouldGoDisorganizing = true;
            break;
          }
        }
        
        if (shouldGoDisorganizing) {
          // Store current pattern as original before disorganizing
          originalM = m;
          originalN = n;
          particleState = "disorganizing";
          stateStartTime = currentTimeMs;
        }
      } else if (timeInState >= reorganizeDuration) {
        particleState = "organized";
        stateStartTime = currentTimeMs;
      }
      break;
      
    case "organized":
      // Check if keys are held - go to disorganizing state
      if (keysPressed.size > 0) {
        // Check if any key has been held long enough to trigger disorganization
        let shouldGoDisorganizing = false;
        for (let key of keysPressed) {
          if (keyPressStartTimes[key] && (currentTimeMs - keyPressStartTimes[key] > holdThreshold)) {
            shouldGoDisorganizing = true;
            break;
          }
        }
        
        if (shouldGoDisorganizing) {
          // Store current pattern as original before disorganizing
          originalM = m;
          originalN = n;
          particleState = "disorganizing";
          stateStartTime = currentTimeMs;
        }
      }
      break;
      
    case "slideshow":
      // Handle slideshow progression
      handleSlideshowState(currentTimeMs);
      break;
      
    case "random":
      // Check if keys have been held long enough total to trigger slideshow
      if (keysPressed.size > 0) {
        let shouldTriggerSlideshow = false;
        let triggerKey = null;
        for (let key of keysPressed) {
          if (keyPressStartTimes[key] && 
              (currentTimeMs - keyPressStartTimes[key] >= disorganizeDuration) &&
              !keysSlideshowTriggered.has(key)) {
            shouldTriggerSlideshow = true;
            triggerKey = key;
            break;
          }
        }
        
        if (shouldTriggerSlideshow) {
          // Mark this key as having triggered a slideshow
          keysSlideshowTriggered.add(triggerKey);
          
          // Start slideshow mode
          slideshowState = "fading_out";
          slideshowStartTime = currentTimeMs;
          currentSentenceIndex = 0;
          // Get the first pressed key for the slideshow
          currentSlideshowKey = triggerKey;
          // Turn off all MIDI notes
          for (let key of keysPressed) {
            sendMIDINoteOff(key);
          }
          particleState = "slideshow";
          stateStartTime = currentTimeMs;
        }
      }
      // Stay in random state while keys are held
      // Only transition to reorganizing when keys are released (handled in keyReleased)
      break;
  }
  
  // Only draw particles if not in the middle of showing slideshow text
  if (slideshowState !== "showing") {
    for (let i=0; i<particles.length; i++) {
      particles[i].update();
      particles[i].display();
    }
  } else {
    // Still update particles during slideshow to maintain state, but don't display
    for (let i=0; i<particles.length; i++) {
      particles[i].update();
    }
  }
}

function handleSlideshowState(currentTimeMs) {
  let timeInSlideshow = currentTimeMs - slideshowStartTime;
  
  switch(slideshowState) {
    case "fading_out":
      // Fade out particles
      let fadeOutProgress = timeInSlideshow / particleFadeDuration;
      particleOpacity = max(0, 255 * (1 - fadeOutProgress));
      
      if (timeInSlideshow >= particleFadeDuration) {
        slideshowState = "showing";
        slideshowStartTime = currentTimeMs;
        currentSentenceIndex = 0;
      }
      break;
      
    case "showing":
      // Show sentences one by one
      let sentenceProgress = timeInSlideshow / sentenceDuration;
      currentSentenceIndex = floor(sentenceProgress);
      
      // Check if slideshow is complete
      if (timeInSlideshow >= slideshowDuration) {
        slideshowState = "fading_in";
        slideshowStartTime = currentTimeMs;
      }
      break;
      
    case "fading_in":
      // Fade in particles
      let fadeInProgress = timeInSlideshow / particleFadeDuration;
      particleOpacity = min(255, 255 * fadeInProgress);
      
      if (timeInSlideshow >= particleFadeDuration) {
        // Return to organized state
        slideshowState = "none";
        particleState = "organized";
        stateStartTime = currentTimeMs;
        particleOpacity = 255;
        currentSlideshowKey = null;
      }
      break;
  }
  
  // Render slideshow if we're showing text
  if (slideshowState === "showing") {
    renderSlideshow();
  }
}

function renderSlideshow() {
  // Black background
  background(0);
  
  // Get current sentence
  if (currentSlideshowKey && slideshowTexts[currentSlideshowKey]) {
    let sentences = slideshowTexts[currentSlideshowKey];
    let sentenceIndex = min(currentSentenceIndex, sentences.length - 1);
    let currentSentence = sentences[sentenceIndex];
    
    // Calculate fade for text
    let timeInSlideshow = millis() - slideshowStartTime;
    let timeInCurrentSentence = timeInSlideshow % sentenceDuration;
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
  
  // Start quick reorganization
  particleState = "reorganizing";
  stateStartTime = millis();
}

function mousePressed() {
  // Only allow pattern change if currently organized
  if (particleState === "organized") {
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
      keysPressed.add(key);
      keyPressStartTimes[key] = millis(); // Record the start time of the key press
      // Send MIDI note on for newly pressed key
      sendMIDINoteOn(key);
      // Play sound for this newly pressed key
      playNewSounds([key]);
      
      // Trigger immediate pattern change on any new key press (except during slideshow)
      if (particleState === "organized" || particleState === "reorganizing") {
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
    
    // Clear slideshow tracking for this key
    keysSlideshowTriggered.delete(key);
    
    // Reset combination tracking when keys are released
    if (keysPressed.size === 0) {
      currentCombination = null;
      
      // If we're in slideshow state and no keys are held, end slideshow
      if (particleState === "slideshow") {
        slideshowState = "fading_in";
        slideshowStartTime = millis();
      }
      // If we're in random state and no keys are held, start reorganizing
      else if (particleState === "random") {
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
