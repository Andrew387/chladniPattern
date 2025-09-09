class Particle {
    constructor() {
      this.position = createVector(random(w1, w2), random(h1, h2));
      this.velocity = p5.Vector.random2D();
      this.acceleration = createVector();
      
      this.maxSpeed = 2; 
      this.maxForce = 0.1;
    }
    
    edges() {
      if (this.position.x > w2) {
        this.position.x = w1;
      } else if (this.position.x < w1) {
        this.position.x = w2;
      }
      
      if (this.position.y > h2) {
        this.position.y = h1;
      } else if (this.position.y < h1) {
        this.position.y = h2;
      }
      
    }
    
    seek() {
      let x = map(this.position.x, w1, w2, -1, 1) * scl;
      let y = map(this.position.y, h1, h2, -1, 1) * scl;
      let val = chladni(x, y); 
      
      let target = this.position.copy();
  
      if (abs(val) > threshold) {
        target.x += random(-3, 3);
        target.y += random(-3, 3);
      } 
      
      let desired = p5.Vector.sub(target, this.position);
      desired.setMag(this.maxSpeed);
      let steering = p5.Vector.sub(desired, this.velocity);
      steering.limit(this.maxForce);
      
      return steering;
    }
    
    update() {
      this.edges();
      
      // Behavior depends on current particle state
      if (particleState === "disorganizing") {
        // Gradual disorganization - chaos builds up over time
        let currentTimeMs = millis();
        let timeInState = currentTimeMs - stateStartTime;
        let progress = timeInState / disorganizeDuration;
        progress = constrain(progress, 0, 1);
        
        // Gradually reduce pattern-seeking and increase chaos
        let patternSeekStrength = 1 - progress; // Starts at 1, ends at 0
        let chaosStrength = progress * progress; // Starts at 0, accelerates toward 1
        
        // Mix pattern seeking (diminishing) with chaos (increasing)
        let patternForce = this.seek().mult(patternSeekStrength);
        let chaosForce = p5.Vector.random2D().mult(chaosStrength * 0.5);
        
        this.acceleration.add(patternForce);
        this.acceleration.add(chaosForce);
        this.velocity.add(this.acceleration);
        
        // Speed limit increases with chaos
        let maxSpeedMultiplier = 1 + (progress * 1.5); // 1x to 2.5x speed
        this.velocity.limit(this.maxSpeed * maxSpeedMultiplier);
        
      } else if (particleState === "slideshow") {
        // During slideshow, particles slowly settle and stop moving
        this.velocity.mult(0.95); // Gradually slow down
        
      } else if (particleState === "random") {
        // Random wandering movement
        this.acceleration.add(p5.Vector.random2D().mult(0.1));
        this.velocity.add(this.acceleration);
        this.velocity.limit(this.maxSpeed * 1.5);
        
      } else if (particleState === "reorganizing") {
        // Gradually seek the pattern with increasing strength
        let currentTimeMs = millis();
        let timeInState = currentTimeMs - stateStartTime;
        let progress = timeInState / reorganizeDuration;
        progress = constrain(progress, 0, 1);
        
        // Mix random movement with pattern seeking
        let randomForce = p5.Vector.random2D().mult(0.1 * (1 - progress));
        let seekForce = this.seek().mult(progress);
        
        this.acceleration.add(randomForce);
        this.acceleration.add(seekForce);
        this.velocity.add(this.acceleration);
        this.velocity.limit(this.maxSpeed);
        
      } else { // "organized" state
        // Normal pattern-seeking behavior
        this.acceleration.add(this.seek());
        this.velocity.add(this.acceleration);
        this.velocity.limit(this.maxSpeed);
      }
      
      this.position.add(this.velocity);
      this.acceleration.mult(0);
    }
    
    display() {
      stroke(255, particleOpacity);
      point(this.position.x, this.position.y);
    }
  }