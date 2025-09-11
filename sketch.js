/*
----- Coding Tutorial by Patt Vira ----- 
Name: Chladni Patterns (Particles)
Video Tutorial: https://youtu.be/J-siGcsK2k8

Connect with Patt: @pattvira
https://www.pattvira.com/
----------------------------------------
*/

let particles = []; let num = 10000;
let m = 5; let n = 4; let threshold = 0.05;
let minMN = 1; let maxMN = 6;
let margin = 50; let w1, w2, h1, h2;
let scl = 1.2;

// ===== TIMING CONTROL VARIABLES =====
// These control the duration of each phase (in milliseconds)
let disorganizeDuration = 2000;    // How long particles disorganize (chaotic movement)
let randomDuration = 600;         // How long particles move randomly  
let reorganizeDuration = 150;     // How long particles take to settle into pattern (reduced for quicker changes)

// ===== RAPID INTERACTION SYSTEM =====
// Configuration for repeated interaction detection
const RAPID_INTERACTION_CONFIG = {
  requiredPresses: 3,              // Number of presses needed
  timeWindow: 500,                 // Time window in milliseconds
  maxHistorySize: 10               // Maximum size of interaction history to prevent memory leaks
};

// Rapid interaction tracking
let interactionHistory = [];       // Array to store timestamps of key presses
let rapidInteractionTriggered = false; // Flag to prevent multiple triggers

/**
 * Adds a new interaction timestamp to the history
 * @param {number} timestamp - The time in milliseconds when the interaction occurred
 */
function addInteraction(timestamp) {
  interactionHistory.push(timestamp);
  
  // Clean up old interactions outside the time window
  cleanupInteractionHistory(timestamp);
  
  // Limit history size to prevent memory leaks
  if (interactionHistory.length > RAPID_INTERACTION_CONFIG.maxHistorySize) {
    interactionHistory = interactionHistory.slice(-RAPID_INTERACTION_CONFIG.maxHistorySize);
  }
}

/**
 * Removes interactions that are outside the current time window
 * @param {number} currentTime - The current timestamp in milliseconds
 */
function cleanupInteractionHistory(currentTime) {
  const cutoffTime = currentTime - RAPID_INTERACTION_CONFIG.timeWindow;
  interactionHistory = interactionHistory.filter(timestamp => timestamp > cutoffTime);
}

/**
 * Checks if rapid interaction conditions are met
 * @param {number} currentTime - The current timestamp in milliseconds
 * @returns {boolean} True if rapid interaction is detected
 */
function checkRapidInteraction(currentTime) {
  cleanupInteractionHistory(currentTime);
  
  if (interactionHistory.length >= RAPID_INTERACTION_CONFIG.requiredPresses) {
    const oldestRelevantTime = interactionHistory[interactionHistory.length - RAPID_INTERACTION_CONFIG.requiredPresses];
    const timeSpan = currentTime - oldestRelevantTime;
    
    console.log(`[RAPID] Checking rapid interaction: ${RAPID_INTERACTION_CONFIG.requiredPresses} presses in ${timeSpan}ms (threshold: ${RAPID_INTERACTION_CONFIG.timeWindow}ms)`);
    
    if (timeSpan <= RAPID_INTERACTION_CONFIG.timeWindow) {
      console.log(`[RAPID] Rapid interaction detected! ${RAPID_INTERACTION_CONFIG.requiredPresses} presses in ${timeSpan}ms`);
      return true;
    }
  }
  
  return false;
}

/**
 * Resets the rapid interaction system
 */
function resetRapidInteraction() {
  rapidInteractionTriggered = false;
  interactionHistory = [];
  console.log(`[RAPID] Rapid interaction system reset`);
}

// ===== VIDEO SYSTEM =====
let particleFadeDuration = 2000;  // How long particles take to fade out/in (much slower, more gradual)
let particleTimeout = 2000;       // Time to wait before returning to video (2 seconds)
let videoFadeDuration = 1000;     // How long video takes to fade in/out

// Video transition system
let videoTransitionState = "playing"; // "playing", "delay", "fading_out", "fading_in"
let videoTransitionStartTime = 0;
let videoDelayDuration = 5000; // 5 seconds delay between videos
let nextVideoQueued = false; // Flag to track if user requested next video during delay

// Video scaling system
let videoIsFullscreen = false; // Track if video is in fullscreen mode
let videoWasFullscreenBeforeFade = false; // Track if video was fullscreen when fade started
let videoScaleFactor = 1.0; // Current scale factor (1.0 = normal size, higher = towards fullscreen)
let targetVideoScaleFactor = 1.0; // Target scale factor for smooth transitions

// Video sequence data - all videos in order
const videoSequence = [
  // Chapter 1
  'Chapter_01/Chapter_01_P103.mp4',
  'Chapter_01/Chapter_01_P104.mp4', 
  'Chapter_01/Chapter_01_P120.mp4',
  'Chapter_01/Chapter_01_P280.mp4',
  // Chapter 2
  'Chapter_02/Chapter_02_P205.mp4',
  'Chapter_02/Chapter_02_P215.mp4',
  'Chapter_02/Chapter_02_P220.mp4', 
  'Chapter_02/Chapter_02_P232.mp4',
  // Chapter 3
  'Chapter_03/Chapter_03_P225.mp4',
  'Chapter_03/Chapter_03_P230.mp4',
  'Chapter_03/Chapter_03_P240.mp4',
  'Chapter_03/Chapter_03_P270.mp4',
  // Chapter 4
  'Chapter_04/Chapter_04_P170.mp4',
  'Chapter_04/Chapter_04_P237.mp4',
  'Chapter_04/Chapter_04_P238.mp4',
  'Chapter_04/Chapter_04_P239.mp4'
];

// Video state
let videoElement = null;          // Reference to the video element
let p5VideoElement = null;        // p5.js MediaElement wrapper
let currentVideoIndex = 0;        // Index of current video in sequence
let videoOpacity = 1;             // Current video opacity (smoothly interpolated)
let targetVideoOpacity = 1;       // Target video opacity for smooth transitions
let videoStarted = false;         // Track if video has been started by user interaction
let particleOpacity = 80;         // Current particle opacity (smoothly interpolated)
let targetParticleOpacity = 80;   // Target particle opacity for smooth transitions
let lastKeyPressTime = 0;         // Track when keys were last pressed
let videoPausedTime = 0;          // Track video position when paused

// Video display settings - these will be calculated to maintain aspect ratio
let videoDisplayWidth = 400;      // Calculated width of video in canvas (50% of 800)
let videoDisplayHeight = 250;     // Calculated height of video in canvas (50% of 500)

// State management
let particleState = "background"; // "background", "organizing", "visible", "fading_out"
let stateStartTime = 0;           // When current state began
let targetM = m;                  // Target pattern values
let targetN = n;
let originalM = m;                // Original pattern values before disorganization
let originalN = n;
let patternOrganized = false;     // Track if particles are currently in organized pattern

// Key press timing
let keyPressStartTimes = {};      // Track when each key was first pressed

// ===== INTERACTION TRACKING =====
let keysPressed = new Set(); // Track which keys are currently pressed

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

// Valid WASD keys for interaction
const validKeys = ['w', 'a', 's', 'd'];

// ===== SOUND SYSTEM =====
let sounds = {}; // Object to store sound files

// Sound mappings for each celestial body
const soundMap = {
  'w': 'C.wav',        // Eclipse (W key - top) - C note
  'a': 'E.wav',        // Moon (A key - left) - E note  
  's': 'G.wav',        // Orbit (S key - bottom) - G note
  'd': 'E_top.wav'     // Sun (D key - right) - E_top note
};



function preload() {
  // Load sound files from SoundsChopard folder
  for (let key in soundMap) {
    let soundFile = soundMap[key];
    sounds[key] = loadSound(`SoundsChopard/${soundFile}`);
    console.log(`[SOUND] Loading sound for ${key}: ${soundFile}`);
  }
  
  // MIDI functionality remains active
}

function setup() {
  createCanvas(900, 350);
  w1 = margin; w2 = width - margin;
  h1 = margin; h2 = height - margin;
  for (let i=0; i<num; i++) {
    particles.push(new Particle());
  }
  
  // Initialize MIDI
  initializeMIDI();
  
  // Check if sounds loaded properly
  let soundsLoaded = 0;
  let totalSounds = Object.keys(soundMap).length;
  for (let key in sounds) {
    if (sounds[key].isLoaded()) {
      soundsLoaded++;
    }
  }
  console.log(`[SOUND] Loaded ${soundsLoaded}/${totalSounds} sound files`);
  
  // Get reference to video element and create p5 wrapper
  videoElement = document.getElementById('slideshow-video');
  if (videoElement) {
    console.log(`[DEBUG] Video element found: ${videoElement.src}`);
    console.log(`[DEBUG] Video readyState: ${videoElement.readyState}`);
    
    // Create p5.js MediaElement wrapper for better compatibility
    try {
      // Start with the first video in the sequence
      p5VideoElement = createVideo(videoSequence[currentVideoIndex]);
      p5VideoElement.hide(); // Hide the default video element
      p5VideoElement.volume(0.7); // Set video volume to 70%
      
      // Add event listener for when video ends to start transition
      p5VideoElement.onended(() => {
        if (videoTransitionState === "playing") {
          startVideoTransition();
        }
      });
      
      console.log(`[DEBUG] p5.js video element created successfully with: ${videoSequence[currentVideoIndex]}`);
    } catch (error) {
      console.error(`[DEBUG] Error creating p5 video element:`, error);
    }
    
    videoElement.addEventListener('loadeddata', () => {
      console.log(`[DEBUG] Video loadeddata event: readyState=${videoElement.readyState}`);
    });
    
    videoElement.addEventListener('canplay', () => {
      console.log(`[DEBUG] Video canplay event: readyState=${videoElement.readyState}`);
    });
    
    videoElement.addEventListener('error', (e) => {
      console.error(`[DEBUG] Video error:`, e);
    });
    
    // Add event listener for when HTML video ends
    videoElement.addEventListener('ended', () => {
      if (videoTransitionState === "playing") {
        startVideoTransition();
      }
    });
    
    // Set the initial video source
    videoElement.src = videoSequence[currentVideoIndex];
    
    // Initialize video scale based on starting chapter
    initializeVideoScale();
    
    // Don't auto-play the video immediately due to browser autoplay policies
    // Instead, we'll handle the first play on user interaction
    console.log(`[DEBUG] Video setup complete - will start on first user interaction`);
  } else {
    console.error(`[DEBUG] Video element not found!`);
  }
}

function draw() {
  background(0);
  
  // Handle state transitions based on timing
  let currentTimeMs = millis();
  let timeInState = currentTimeMs - stateStartTime;
  
  // Only log every 60 frames to avoid spam
  if (frameCount % 60 === 0) {
    console.log(`[DEBUG] Frame: particleState=${particleState}, videoTransitionState=${videoTransitionState}, videoFullscreen=${videoIsFullscreen}, wasFullscreenBeforeFade=${videoWasFullscreenBeforeFade}, videoScale=${videoScaleFactor.toFixed(2)}->${targetVideoScaleFactor.toFixed(2)}, keysPressed=${keysPressed.size}, timeInState=${timeInState}, videoOpacity=${videoOpacity.toFixed(3)}, targetVideoOpacity=${targetVideoOpacity.toFixed(3)}, particleOpacity=${particleOpacity.toFixed(1)}, targetParticleOpacity=${targetParticleOpacity.toFixed(1)}`);
  }
  
  // Check for key hold longer than 2 seconds to trigger video fade out
  let keyHeldFor2Seconds = false;
  if (keysPressed.size > 0) {
    for (let key of keysPressed) {
      if (keyPressStartTimes[key] && (currentTimeMs - keyPressStartTimes[key] >= 2000)) {
        keyHeldFor2Seconds = true;
        break;
      }
    }
  }
  
  // If a key is held for 2+ seconds and we're not already in visible state, transition to visible
  if (keyHeldFor2Seconds && particleState !== "visible") {
    console.log(`[DEBUG] Key held for 2+ seconds: Transitioning to visible state with video fade out`);
    pauseVideo();
    particleState = "visible";
    stateStartTime = currentTimeMs;
    generateNewPattern();
  }
  
  // Check if we should return to background after 2 seconds of no key presses
  if (keysPressed.size === 0 && lastKeyPressTime > 0 && 
      (currentTimeMs - lastKeyPressTime >= particleTimeout) && 
      particleState === "visible") {
    console.log(`[DEBUG] Timeout triggered: Starting fade out to background. lastKeyPressTime=${lastKeyPressTime}, currentTime=${currentTimeMs}, timeSince=${currentTimeMs - lastKeyPressTime}`);
    // Start fading out particles to return to background state
    particleState = "fading_out";
    stateStartTime = currentTimeMs;
    lastKeyPressTime = 0; // Reset the timer
  }
  
  // Handle state-specific logic and set target opacities for smooth transitions
  switch(particleState) {
    case "background":
      // Particles are visible in background with random movement, video is playing
      targetParticleOpacity = 80; // Increased opacity for better visibility of background particles
      targetVideoOpacity = 1; // Full video opacity
      patternOrganized = false; // Particles are in random state
      break;
      
    case "organizing":
      // Particles are organizing into pattern while video continues playing
      targetParticleOpacity = 150; // Medium opacity while organizing
      targetVideoOpacity = 0.8; // Slightly dimmed video
      patternOrganized = true; // Particles seek pattern
      break;
      
    case "visible":
      // Particles are fully visible, video is paused and hidden (rapid interaction mode)
      targetParticleOpacity = 255; // Full opacity
      targetVideoOpacity = 0; // Hidden video
      patternOrganized = true; // Particles seek pattern
      
      // Update last key press time if keys are still being pressed
      if (keysPressed.size > 0) {
        lastKeyPressTime = currentTimeMs;
        console.log(`[DEBUG] Keys still pressed, updating lastKeyPressTime to ${lastKeyPressTime}`);
      }
      break;
      
    case "fading_out":
      // Fade out particles to return to background state
      if (timeInState >= particleFadeDuration) {
        console.log(`[DEBUG] Fade out complete - switching to background state and resuming video`);
        particleState = "background";
        stateStartTime = currentTimeMs;
        targetParticleOpacity = 80;
        targetVideoOpacity = 1;
        patternOrganized = false; // Return to random movement
        
        // Reset rapid interaction system when returning to background
        resetRapidInteraction();
        
        // Clear fullscreen fade tracking since we're returning to normal video
        videoWasFullscreenBeforeFade = false;
        
        // Resume video if it was paused
        resumeVideo();
      } else {
        // Calculate fade progress (clamped between 0 and 1)
        let fadeOutProgress = min(1.0, timeInState / particleFadeDuration);
        // Apply easing for smoother transition (ease-in)
        fadeOutProgress = Math.pow(fadeOutProgress, 3);
        targetParticleOpacity = max(80, 255 * (1 - fadeOutProgress)); // Fade to background opacity (80)
        
        // Set target video opacity for smooth fade in while particles fade out
        targetVideoOpacity = min(1, fadeOutProgress);
        
        console.log(`[DEBUG] Fading out: progress=${fadeOutProgress.toFixed(3)}, targetParticleOpacity=${targetParticleOpacity.toFixed(1)}, targetVideoOpacity=${targetVideoOpacity.toFixed(3)}`);
      }
      break;
  }
  
  // Handle video transitions (fade in/out and delays)
  handleVideoTransitions();
  
  // Apply smooth transitions to particle opacity, video opacity, and video scale
  let particleLerpSpeed = 0.08; // Adjust this for faster/slower particle transitions
  let videoLerpSpeed = 0.06; // Slightly slower video transitions for smoother effect
  let videoScaleLerpSpeed = 0.05; // Slower scaling for smooth transition
  
  let oldParticleOpacity = particleOpacity;
  let oldVideoOpacity = videoOpacity;
  let oldVideoScaleFactor = videoScaleFactor;
  
  particleOpacity = lerp(particleOpacity, targetParticleOpacity, particleLerpSpeed);
  videoOpacity = lerp(videoOpacity, targetVideoOpacity, videoLerpSpeed);
  videoScaleFactor = lerp(videoScaleFactor, targetVideoScaleFactor, videoScaleLerpSpeed);
  
  // Debug log when there's a significant opacity transition happening
  if ((abs(particleOpacity - targetParticleOpacity) > 5 || abs(videoOpacity - targetVideoOpacity) > 0.05) && frameCount % 30 === 0) {
    console.log(`[OPACITY] Transitions: particle=${particleOpacity.toFixed(1)}->${targetParticleOpacity.toFixed(1)}, video=${videoOpacity.toFixed(3)}->${targetVideoOpacity.toFixed(3)}`);
  }
  
  // Draw particles FIRST (behind video)
  for (let i=0; i<particles.length; i++) {
    particles[i].update();
    particles[i].display();
  }
  
  // Draw video AFTER particles (in front of particles) if it should be visible
  if (videoOpacity > 0) {
    drawVideoToCanvas();
  }
  
  // Rapid interaction debug visualizer removed
}

function calculateVideoDisplaySize(videoElement) {
  let videoNaturalWidth, videoNaturalHeight;
  
  // Get the natural dimensions of the video
  if (p5VideoElement && p5VideoElement.width && p5VideoElement.height) {
    videoNaturalWidth = p5VideoElement.width;
    videoNaturalHeight = p5VideoElement.height;
  } else if (videoElement && videoElement.videoWidth && videoElement.videoHeight) {
    videoNaturalWidth = videoElement.videoWidth;
    videoNaturalHeight = videoElement.videoHeight;
  } else {
    // Fallback to default dimensions if we can't get natural size
    return { width: 400, height: 250 };
  }
  
  // Calculate the aspect ratio
  let videoAspectRatio = videoNaturalWidth / videoNaturalHeight;
  let canvasAspectRatio = width / height;
  
  // Calculate normal (small) size first
  let normalWidth, normalHeight;
  if (videoAspectRatio > canvasAspectRatio) {
    normalWidth = width * 0.5; // Use 50% of canvas width for smaller video
    normalHeight = normalWidth / videoAspectRatio;
  } else {
    normalHeight = height * 0.5; // Use 50% of canvas height for smaller video
    normalWidth = normalHeight * videoAspectRatio;
  }
  
  // Calculate fullscreen size - fit completely within canvas boundaries
  let fullscreenWidth, fullscreenHeight;
  
  // Choose the constraining dimension to ensure video fits entirely within canvas
  if (videoAspectRatio > canvasAspectRatio) {
    // Video is wider relative to canvas - constrain by canvas width
    fullscreenWidth = width;
    fullscreenHeight = fullscreenWidth / videoAspectRatio;
  } else {
    // Video is taller relative to canvas - constrain by canvas height  
    fullscreenHeight = height;
    fullscreenWidth = fullscreenHeight * videoAspectRatio;
  }
  
  // Double-check that we don't exceed canvas boundaries
  if (fullscreenWidth > width || fullscreenHeight > height) {
    console.log(`[DEBUG] Fullscreen video size exceeded canvas: ${fullscreenWidth}x${fullscreenHeight} vs canvas ${width}x${height}`);
    // Recalculate using the more restrictive dimension
    if (fullscreenWidth > width) {
      fullscreenWidth = width;
      fullscreenHeight = fullscreenWidth / videoAspectRatio;
    }
    if (fullscreenHeight > height) {
      fullscreenHeight = height;
      fullscreenWidth = fullscreenHeight * videoAspectRatio;
    }
  }
  
  // Determine which scale factor to use based on fade state
  let currentScaleFactor = videoScaleFactor;
  if (videoWasFullscreenBeforeFade && (particleState === "visible" || targetVideoOpacity < 1)) {
    // During fade from fullscreen to particles, use the scale factor that was active when fade started
    currentScaleFactor = calculateFullscreenScaleFactor();
  }
  
  // Interpolate between normal and fullscreen sizes based on scale factor
  // Scale factor: 1.0 = normal size, 2.0 = fullscreen size
  let scaleLerpFactor = currentScaleFactor - 1.0; // Convert to 0.0-1.0 range
  let displayWidth = lerp(normalWidth, fullscreenWidth, scaleLerpFactor);
  let displayHeight = lerp(normalHeight, fullscreenHeight, scaleLerpFactor);
  
  return { width: displayWidth, height: displayHeight };
}

function calculateFullscreenScaleFactor() {
  // This returns what the scale factor should be for fullscreen mode
  // We can adjust this value to control the scaling transition
  return 2.0; // 2.0 means fullscreen is 2x the interpolation from normal
}

function getCurrentChapter() {
  // Determine which chapter the current video belongs to
  let currentVideoPath = videoSequence[currentVideoIndex];
  if (currentVideoPath.includes('Chapter_01')) return 1;
  if (currentVideoPath.includes('Chapter_02')) return 2;
  if (currentVideoPath.includes('Chapter_03')) return 3;
  if (currentVideoPath.includes('Chapter_04')) return 4;
  return 1; // Default to chapter 1
}

function shouldStartInFullscreen() {
  // Check if current video should start in fullscreen mode
  let chapter = getCurrentChapter();
  return chapter === 3 || chapter === 4;
}

function initializeVideoScale() {
  // Set initial video scale based on chapter
  let chapter = getCurrentChapter();
  let currentVideo = videoSequence[currentVideoIndex];
  
  if (shouldStartInFullscreen()) {
    console.log(`[DEBUG] Video: ${currentVideo} (Chapter ${chapter}) - starting in fullscreen mode`);
    videoIsFullscreen = true;
    videoScaleFactor = calculateFullscreenScaleFactor();
    targetVideoScaleFactor = calculateFullscreenScaleFactor();
  } else {
    console.log(`[DEBUG] Video: ${currentVideo} (Chapter ${chapter}) - starting in normal mode`);
    videoIsFullscreen = false;
    videoScaleFactor = 1.0;
    targetVideoScaleFactor = 1.0;
  }
}

function drawVideoToCanvas() {
  // Try to use p5 video element first, fallback to HTML video element
  let videoToDraw = p5VideoElement || videoElement;
  
  if (videoToDraw) {
    // Check readiness differently for p5 vs HTML video elements
    let isReady = false;
    if (p5VideoElement) {
      // For p5 MediaElement, we can try to draw it directly
      isReady = true;
    } else if (videoElement && videoElement.readyState >= 2) {
      isReady = true;
    }
    
    if (isReady) {
      try {
        push();
        
        // Apply video opacity by setting tint
        tint(255, videoOpacity * 255);
        
        // Calculate proper video display size maintaining aspect ratio
        let videoDimensions = calculateVideoDisplaySize(videoToDraw);
        videoDisplayWidth = videoDimensions.width;
        videoDisplayHeight = videoDimensions.height;
        
        // Calculate position to center the video in canvas
        let x = (width - videoDisplayWidth) / 2;
        let y = (height - videoDisplayHeight) / 2;
        
        // Draw video to canvas
        image(videoToDraw, x, y, videoDisplayWidth, videoDisplayHeight);
        
        pop();
        
        // Only log video drawing occasionally to avoid spam
        if (frameCount % 120 === 0) {
          console.log(`[DEBUG] Drew video to canvas: opacity=${videoOpacity.toFixed(3)}, pos=(${x.toFixed(1)},${y.toFixed(1)}), size=(${videoDisplayWidth.toFixed(1)},${videoDisplayHeight.toFixed(1)}), canvas=(${width},${height}), scale=${videoScaleFactor.toFixed(2)}, using=${p5VideoElement ? 'p5Video' : 'htmlVideo'}`);
        }
      } catch (error) {
        console.error(`[DEBUG] Error drawing video to canvas:`, error);
        console.log(`[DEBUG] Video element type:`, typeof videoToDraw);
        console.log(`[DEBUG] Video element:`, videoToDraw);
      }
    } else {
      if (frameCount % 120 === 0) {
        console.log(`[DEBUG] Video not ready for drawing: p5Video=${!!p5VideoElement}, htmlVideo readyState=${videoElement ? videoElement.readyState : 'null'}`);
      }
    }
  } else {
    if (frameCount % 120 === 0) {
      console.log(`[DEBUG] No video element available for drawing`);
    }
  }
}

function pauseVideo() {
  // Remember if video was fullscreen when pausing for particle mode
  if (videoIsFullscreen) {
    videoWasFullscreenBeforeFade = true;
    console.log(`[DEBUG] Video was fullscreen, preserving size for fade out`);
  }
  
  if (p5VideoElement) {
    p5VideoElement.pause();
    console.log(`[DEBUG] p5 Video paused`);
  } else if (videoElement && !videoElement.paused) {
    videoPausedTime = videoElement.currentTime;
    videoElement.pause();
    console.log(`[DEBUG] HTML Video paused at: ${videoPausedTime} seconds`);
  } else {
    console.log(`[DEBUG] pauseVideo called but video is already paused or null`);
  }
}

function resumeVideo() {
  // Clear the fullscreen fade tracking when resuming video
  videoWasFullscreenBeforeFade = false;
  console.log(`[DEBUG] Resuming video and clearing fullscreen fade tracking`);
  
  if (p5VideoElement) {
    p5VideoElement.play();
    console.log(`[DEBUG] p5 Video resumed`);
  } else if (videoElement && videoElement.paused) {
    videoElement.currentTime = videoPausedTime;
    videoElement.play().then(() => {
      console.log(`[DEBUG] HTML Video resumed from: ${videoPausedTime} seconds`);
    }).catch(err => {
      console.error(`[DEBUG] Error resuming HTML video:`, err);
    });
  } else {
    console.log(`[DEBUG] resumeVideo called but video is already playing or null`);
  }
}

function nextVideo() {
  console.log(`[DEBUG] nextVideo called - current state: ${videoTransitionState}`);
  
  // If we're already in delay or transition, user wants to skip to next immediately
  if (videoTransitionState === "delay" || videoTransitionState === "fading_out" || videoTransitionState === "fading_in") {
    nextVideoQueued = true;
    console.log(`[DEBUG] Next video queued - will skip current transition`);
    skipToNextVideo();
    return;
  }
  
  // If currently playing, start fade out transition
  if (videoTransitionState === "playing") {
    startVideoTransition();
  }
}

function startVideoTransition() {
  console.log(`[DEBUG] Starting video transition from current video`);
  videoTransitionState = "fading_out";
  videoTransitionStartTime = millis();
  targetVideoOpacity = 0;
}

function skipToNextVideo() {
  console.log(`[DEBUG] Skipping to next video immediately`);
  // Move to next video in sequence
  currentVideoIndex = (currentVideoIndex + 1) % videoSequence.length;
  console.log(`[DEBUG] Moving to next video: ${videoSequence[currentVideoIndex]} (index ${currentVideoIndex})`);
  
  // Reset transition state, opacity, and initialize scale based on chapter
  videoTransitionState = "playing";
  targetVideoOpacity = 1;
  videoOpacity = 1;
  nextVideoQueued = false;
  videoWasFullscreenBeforeFade = false;
  
  // Initialize video scale based on chapter (Chapters 3&4 start fullscreen)
  initializeVideoScale();
  
  // Update p5 video element
  if (p5VideoElement) {
    // Remove the old video element
    p5VideoElement.remove();
    
    // Create new video element with next video
    p5VideoElement = createVideo(videoSequence[currentVideoIndex]);
    p5VideoElement.hide();
    p5VideoElement.volume(0.7); // Set video volume to 70%
    p5VideoElement.onended(() => {
      if (videoTransitionState === "playing") {
        startVideoTransition();
      }
    });
    
    // If video was playing, start the new one
    if (videoStarted) {
      p5VideoElement.play();
    }
  }
  
  // Update HTML video element source as well
  if (videoElement) {
    videoElement.src = videoSequence[currentVideoIndex];
    if (videoStarted) {
      videoElement.play();
    }
  }
}

function setVideoFullscreen() {
  if (!videoIsFullscreen) {
    videoIsFullscreen = true;
    targetVideoScaleFactor = calculateFullscreenScaleFactor();
    console.log(`[DEBUG] Setting video to fullscreen mode - scaling from ${videoScaleFactor.toFixed(2)} to ${targetVideoScaleFactor.toFixed(2)}`);
  } else {
    console.log(`[DEBUG] Video already in fullscreen mode - no change`);
  }
}

function handleVideoTransitions() {
  let currentTime = millis();
  let timeInTransition = currentTime - videoTransitionStartTime;
  
  switch(videoTransitionState) {
    case "fading_out":
      if (timeInTransition >= videoFadeDuration || nextVideoQueued) {
        // Fade out complete, start delay
        console.log(`[DEBUG] Fade out complete, starting delay period`);
        videoTransitionState = "delay";
        videoTransitionStartTime = currentTime;
        targetVideoOpacity = 0;
        
        if (nextVideoQueued) {
          skipToNextVideo();
        }
      } else {
        // Calculate fade out progress
        let fadeProgress = timeInTransition / videoFadeDuration;
        targetVideoOpacity = 1 - fadeProgress;
      }
      break;
      
    case "delay":
      // Keep video opacity at 0 during delay
      targetVideoOpacity = 0;
      
      if (timeInTransition >= videoDelayDuration || nextVideoQueued) {
        // Delay complete, move to next video and start fade in
        console.log(`[DEBUG] Delay complete, switching to next video`);
        currentVideoIndex = (currentVideoIndex + 1) % videoSequence.length;
        
        // Initialize video scale based on chapter when changing videos
        videoWasFullscreenBeforeFade = false;
        
        // Set scale based on chapter (after updating currentVideoIndex)
        initializeVideoScale();
        
        // Update video elements
        if (p5VideoElement) {
          p5VideoElement.remove();
          p5VideoElement = createVideo(videoSequence[currentVideoIndex]);
          p5VideoElement.hide();
          p5VideoElement.volume(0.7);
          p5VideoElement.onended(() => {
            if (videoTransitionState === "playing") {
              startVideoTransition();
            }
          });
          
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
        
        videoTransitionState = "fading_in";
        videoTransitionStartTime = currentTime;
        nextVideoQueued = false;
      }
      break;
      
    case "fading_in":
      if (timeInTransition >= videoFadeDuration) {
        // Fade in complete, return to playing state
        console.log(`[DEBUG] Fade in complete, video playing normally`);
        videoTransitionState = "playing";
        targetVideoOpacity = 1;
      } else {
        // Calculate fade in progress
        let fadeProgress = timeInTransition / videoFadeDuration;
        targetVideoOpacity = fadeProgress;
      }
      break;
  }
}

function previousVideo() {
  console.log(`[DEBUG] previousVideo called - current state: ${videoTransitionState}`);
  
  // Move to previous video in sequence
  currentVideoIndex = (currentVideoIndex - 1 + videoSequence.length) % videoSequence.length;
  console.log(`[DEBUG] Moving to previous video: ${videoSequence[currentVideoIndex]} (index ${currentVideoIndex})`);
  
  // Reset transition state, opacity, and initialize scale based on chapter
  videoTransitionState = "playing";
  targetVideoOpacity = 1;
  videoOpacity = 1;
  nextVideoQueued = false;
  videoWasFullscreenBeforeFade = false;
  
  // Initialize video scale based on chapter (Chapters 3&4 start fullscreen)
  initializeVideoScale();
  
  // Update p5 video element
  if (p5VideoElement) {
    // Remove the old video element
    p5VideoElement.remove();
    
    // Create new video element with previous video
    p5VideoElement = createVideo(videoSequence[currentVideoIndex]);
    p5VideoElement.hide();
    p5VideoElement.volume(0.7); // Set video volume to 70%
    p5VideoElement.onended(() => {
      if (videoTransitionState === "playing") {
        startVideoTransition();
      }
    });
    
    // If video was playing, start the new one
    if (videoStarted) {
      p5VideoElement.play();
    }
  }
  
  // Update HTML video element source as well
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
      console.log(`[DEBUG] p5 Video started on first user interaction: ${videoSequence[currentVideoIndex]}`);
    } else if (videoElement) {
      videoElement.play().then(() => {
        console.log(`[DEBUG] HTML Video started on first user interaction: ${videoSequence[currentVideoIndex]}`);
      }).catch(err => {
        console.error(`[DEBUG] Error starting HTML video on first interaction:`, err);
      });
    }
  }
}

/**
 * Draws debug information for the rapid interaction system
 */
function drawRapidInteractionDebug() {
  push();
  
  // Clean up history for accurate display
  cleanupInteractionHistory(millis());
  
  // Draw background for debug info
  fill(0, 150);
  stroke(255);
  strokeWeight(1);
  rect(10, 10, 200, 80);
  
  // Title
  fill(255);
  textSize(14);
  textAlign(LEFT, TOP);
  text("Rapid Interaction Debug", 15, 20);
  
  // Current count
  fill(255);
  textSize(12);
  text(`Interactions: ${interactionHistory.length}/${RAPID_INTERACTION_CONFIG.requiredPresses}`, 15, 40);
  
  // Time window visualization
  const currentTime = millis();
  const windowStart = currentTime - RAPID_INTERACTION_CONFIG.timeWindow;
  
  // Draw timeline
  stroke(100);
  strokeWeight(2);
  line(15, 65, 190, 65);
  
  // Draw window indicator
  stroke(255, 100);
  strokeWeight(4);
  line(160, 65, 190, 65);
  
  // Draw interaction points
  if (interactionHistory.length > 0) {
    interactionHistory.forEach((timestamp, index) => {
      const relativeTime = timestamp - windowStart;
      const x = map(relativeTime, 0, RAPID_INTERACTION_CONFIG.timeWindow, 15, 190);
      
      fill(255, 200, 0);
      noStroke();
      circle(x, 65, 6);
      
      // Label recent interactions
      if (index >= interactionHistory.length - 3) {
        fill(255, 200, 0);
        textSize(10);
        textAlign(CENTER, BOTTOM);
        text(`${index + 1}`, x, 60);
      }
    });
  }
  
  // Progress indicator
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
  // Allow pattern change if particles are organizing or fully visible
  if (particleState === "organizing" || particleState === "visible") {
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

// ===== SOUND PLAYBACK FUNCTIONS =====

function playSound(key) {
  if (sounds[key] && sounds[key].isLoaded()) {
    // Set volume to a reasonable level
    sounds[key].setVolume(0.3);
    sounds[key].play();
    console.log(`[SOUND] Playing sound for ${key}: ${soundMap[key]}`);
  } else {
    console.log(`[SOUND] Sound not loaded for ${key}`);
  }
}

function stopSound(key) {
  if (sounds[key] && sounds[key].isPlaying()) {
    sounds[key].stop();
    console.log(`[SOUND] Stopping sound for ${key}`);
  }
}

function keyPressed() {
  let key = keyCode === 32 ? ' ' : String.fromCharCode(keyCode).toLowerCase();
  
  // Start video on first user interaction if it hasn't been started yet
  if (!videoStarted) {
    startVideoOnFirstInteraction();
  }
  
  // Handle arrow keys for video navigation
  if (keyCode === LEFT_ARROW) {
    console.log(`[DEBUG] Left arrow pressed - switching to previous video`);
    highlightSVG('ArrowLeft');
    previousVideo();
    return; // Don't process as WASD key
  }
  
  if (keyCode === RIGHT_ARROW) {
    console.log(`[DEBUG] Right arrow pressed - switching to next video`);
    highlightSVG('ArrowRight');
    nextVideo();
    return; // Don't process as WASD key
  }
  
  // Only handle wasd keys for pattern changes
  if (validKeys.includes(key)) {
    // Record this interaction for rapid interaction tracking
    const currentTime = millis();
    addInteraction(currentTime);
    
    // Highlight the corresponding SVG
    highlightSVG(key);
    
    // Handle video transitions for moon, sun, orbit, eclipse buttons
    // If user is in between videos (delay or transition), trigger next video immediately
    // If currently playing video, toggle fullscreen mode
    if ((videoTransitionState === "delay" || videoTransitionState === "fading_out" || videoTransitionState === "fading_in") && 
        particleState === "background") {
      console.log(`[DEBUG] User pressed ${key} during video transition - triggering next video`);
      nextVideo(); // This will call skipToNextVideo due to current state
    } else if (videoTransitionState === "playing" && particleState === "background") {
      // Only go to fullscreen if video has actually started playing
      // For the first interaction that starts the video, don't go fullscreen
      if (videoStarted) {
        console.log(`[DEBUG] User pressed ${key} during video playback - setting to fullscreen mode`);
        setVideoFullscreen();
      } else {
        console.log(`[DEBUG] User pressed ${key} - starting video in normal mode (first interaction)`);
        // Video will start normally without going to fullscreen
      }
    }
    
    // Add key to pressed set if not already there
    if (!keysPressed.has(key)) {
      keysPressed.add(key);
      keyPressStartTimes[key] = millis(); // Record the start time of the key press
      lastKeyPressTime = millis(); // Update last key press time
      
      // Check for rapid interaction trigger
      const shouldTriggerRapidInteraction = checkRapidInteraction(currentTime);
      
      // Handle different behaviors based on current state
      if (particleState === "background" && shouldTriggerRapidInteraction && !rapidInteractionTriggered) {
        // Rapid interaction: transition to full particle visibility
        rapidInteractionTriggered = true;
        console.log(`[DEBUG] Rapid interaction trigger activated: Starting transition to full particles`);
        
        pauseVideo();
        particleState = "visible";
        stateStartTime = millis();
        generateNewPattern(); // Generate a new pattern for the particles
        console.log(`[DEBUG] Transition started: particleState=${particleState}, stateStartTime=${stateStartTime}, targetParticleOpacity will be 255`);
      } else if (particleState === "background") {
        // In background state: single key press organizes particles
        console.log(`[DEBUG] Key pressed in background state: organizing particles`);
        particleState = "organizing";
        stateStartTime = millis();
        generateNewPattern(); // Generate a new pattern for the particles
        console.log(`[DEBUG] Transition to organizing: particleState=${particleState}, targetParticleOpacity will be 150`);
      } else if (particleState === "organizing" || particleState === "visible") {
        // Already organizing or visible: just change pattern
        generateNewPattern();
      }
      
      // Play sound for this key
      playSound(key);
      
      // Send MIDI note on
      sendMIDINoteOn(key);
      
      // Trigger pattern change on any key press when particles are visible
      if (particleState === "visible" || particleState === "fading_in") {
        generateNewPattern();
      }
    } else {
      // Key is already pressed, still record the interaction for rapid interaction tracking
      console.log(`[RAPID] Key ${key} already pressed, but interaction recorded for rapid detection`);
      
      // Still play sound even if key is already pressed (for rapid interactions)
      playSound(key);
    }
  }
}

function keyReleased() {
  let key = keyCode === 32 ? ' ' : String.fromCharCode(keyCode).toLowerCase();
  
  // Handle arrow key releases
  if (keyCode === LEFT_ARROW) {
    unhighlightSVG('ArrowLeft');
    return; // Don't process as WASD key
  }
  
  if (keyCode === RIGHT_ARROW) {
    unhighlightSVG('ArrowRight');
    return; // Don't process as WASD key
  }
  
  // Only handle wasd keys
  if (validKeys.includes(key)) {
    // Remove highlight from the corresponding SVG
    unhighlightSVG(key);
    
    // Stop sound for this key
    stopSound(key);
    
    // Send MIDI note off
    sendMIDINoteOff(key);
    
    // Remove key from pressed set
    keysPressed.delete(key);
    
    // Clean up timing tracking
    delete keyPressStartTimes[key];
    
    // Handle state transitions when keys are released
    if (keysPressed.size === 0) {
      
      if (particleState === "organizing") {
        // Return to background random state when all keys released during organizing
        console.log(`[DEBUG] All keys released during organizing: returning to background random state`);
        particleState = "background";
        stateStartTime = millis();
        patternOrganized = false;
      } else if (particleState === "visible") {
        // Start timeout timer for visible state
        lastKeyPressTime = millis(); // Start the 2-second timer
        console.log(`[DEBUG] All keys released in visible state: Starting 2-second timeout timer at ${lastKeyPressTime}`);
        console.log(`[DEBUG] Will transition to fading_out after 2 seconds, then to background with targetParticleOpacity=80`);
      }
    } else {
      // If there are still keys pressed, update timing
      if (particleState === "organizing" || particleState === "visible") {
        lastKeyPressTime = millis(); // Update last key press time
        console.log(`[DEBUG] Key released but others still pressed: Updated timer to ${lastKeyPressTime}`);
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
