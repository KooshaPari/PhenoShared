/**
 * Neoglassmorphic UI Enhancements for MCP Platform
 * Adds 3D effects, animations, and interactive elements
 */

document.addEventListener('DOMContentLoaded', function() {
  // Apply 3D tilt effect to panels
  applyTiltEffect();
  
  // Initialize particle background
  initParticleBackground();
  
  // Add hover effects to buttons
  enhanceButtons();
  
  // Add scroll animations
  initScrollAnimations();
  
  // Initialize tooltips
  initTooltips();
  
  // Add panel transition effects
  addPanelTransitions();
});

/**
 * Apply 3D tilt effect to panels
 */
function applyTiltEffect() {
  const panels = document.querySelectorAll('.panel');
  
  panels.forEach(panel => {
    panel.addEventListener('mousemove', function(e) {
      const rect = this.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      const xPercent = x / rect.width;
      const yPercent = y / rect.height;
      
      // Calculate tilt values (max 5 degrees)
      const tiltX = (0.5 - yPercent) * 5;
      const tiltY = (xPercent - 0.5) * 5;
      
      // Apply the tilt effect (slightly reduced intensity)
      this.style.transform = `perspective(1000px) rotateX(${tiltX * 0.8}deg) rotateY(${tiltY * 0.8}deg) translateZ(5px)`;

      // Add subtle highlight effect (using pseudo-element might be better, but keeping JS for now)
      const glareX = xPercent * 100;
      const glareY = yPercent * 100;
      // Use CSS variables for the base background
      const baseBackground = getComputedStyle(this).getPropertyValue('--glass-background').trim() || 'rgba(255, 255, 255, 0.05)';
      this.style.background = `
        radial-gradient(
          circle at ${glareX}% ${glareY}%,
          rgba(255, 255, 255, 0.1) 0%,
          rgba(255, 255, 255, 0.05) 15%,
          transparent 50%
        ),
        ${baseBackground}
      `;
    });

    panel.addEventListener('mouseleave', function() {
      // Reset transform and background
      this.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) translateZ(0)';
      // Reset background to its default (defined in CSS)
      this.style.background = ''; // Let CSS handle the default background

      // Add transition for smooth reset (use CSS variable if defined, fallback)
      const transitionDuration = getComputedStyle(this).getPropertyValue('--transition-normal').trim() || '0.3s';
      this.style.transition = `transform ${transitionDuration} ease, background ${transitionDuration} ease`;

      // Remove transition override after animation completes
      const durationMs = parseFloat(transitionDuration) * 1000;
      setTimeout(() => {
        // Check if the style property still exists before removing
        if (this.style.transition.includes('transform')) {
             this.style.transition = '';
        }
      }, durationMs);
    });
  });
}

/**
 * Initialize particle background (Refined for Dark Theme)
 */
function initParticleBackground() {
  const canvas = document.getElementById('particle-background') || document.createElement('canvas');
  if (!canvas.id) {
      canvas.id = 'particle-background';
      canvas.style.position = 'fixed';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.zIndex = '-1'; // Ensure it's behind content
      canvas.style.pointerEvents = 'none';
      document.body.prepend(canvas);
  }

  const ctx = canvas.getContext('2d');
  let animationFrameId; // To store the requestAnimationFrame ID

  // Particle settings (Reduced count, slower speed for subtlety)
  const particleCount = 35;
  let particles = []; // Use let for reassignment on resize

  function setupCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      createParticles(); // Recreate particles on resize
  }

  function createParticles() {
      particles = []; // Clear existing particles
      for (let i = 0; i < particleCount; i++) {
          particles.push({
              x: Math.random() * canvas.width,
              y: Math.random() * canvas.height,
              radius: Math.random() * 2 + 0.5, // Smaller particles
              // Use colors suitable for dark theme (lighter, less saturated)
              color: getRandomParticleColor(0.3), // Lower opacity
              speedX: Math.random() * 0.2 - 0.1, // Slower speed
              speedY: Math.random() * 0.2 - 0.1  // Slower speed
          });
      }
  }

  // Animation loop
  function animate() {
      animationFrameId = requestAnimationFrame(animate); // Store the ID
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach(particle => {
          particle.x += particle.speedX;
          particle.y += particle.speedY;

          // Boundary checks
          if (particle.x + particle.radius < 0) particle.x = canvas.width + particle.radius;
          if (particle.x - particle.radius > canvas.width) particle.x = -particle.radius;
          if (particle.y + particle.radius < 0) particle.y = canvas.height + particle.radius;
          if (particle.y - particle.radius > canvas.height) particle.y = -particle.radius;

          // Draw particle
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
          ctx.fillStyle = particle.color;
          ctx.fill();
      });

      // Draw connections (subtler)
      particles.forEach((p1, i) => {
          for (let j = i + 1; j < particles.length; j++) {
              const p2 = particles[j];
              const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
              const maxDist = 120; // Slightly larger connection distance

              if (dist < maxDist) {
                  ctx.beginPath();
                  ctx.moveTo(p1.x, p1.y);
                  ctx.lineTo(p2.x, p2.y);
                  // Use a lighter color for connections on dark background
                  ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 * (1 - dist / maxDist)})`;
                  ctx.lineWidth = 0.3; // Thinner lines
                  ctx.stroke();
              }
          }
      });
  }

  // Debounced resize handler
  let resizeTimeout;
  window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      cancelAnimationFrame(animationFrameId); // Stop animation during resize
      resizeTimeout = setTimeout(() => {
          setupCanvas();
          animate(); // Restart animation after resize
      }, 250); // Adjust debounce delay as needed
  });

  // Initial setup and start
  setupCanvas();
  animate();
}

/**
 * Generate a random particle color suitable for dark theme
 */
function getRandomParticleColor(opacity = 1) {
    // Lighter, less saturated versions of theme colors
    const colors = [
        `rgba(100, 181, 246, ${opacity})`, // Lighter Blue
        `rgba(186, 104, 200, ${opacity})`, // Lighter Purple
        `rgba(255, 224, 130, ${opacity})`, // Lighter Orange/Gold
        `rgba(128, 222, 234, ${opacity})`, // Lighter Cyan
        `rgba(200, 200, 200, ${opacity})`  // Light Gray
    ];
    return colors[Math.floor(Math.random() * colors.length)];
}


/**
 * Enhance buttons with hover effects (Refined Further)
 */
function enhanceButtons() {
    const buttons = document.querySelectorAll('button');

    buttons.forEach(button => {
        // Ripple effect remains largely the same, but ensure it's appended correctly
        button.addEventListener('click', function(e) {
            // Prevent multiple ripples if clicked rapidly
            if (this.querySelector('.ripple')) return;

            const rect = this.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const ripple = document.createElement('span');
            ripple.classList.add('ripple');
            // Apply styles via CSS for better separation, but keep JS for dynamic position
            ripple.style.position = 'absolute';
            ripple.style.top = `${y}px`;
            ripple.style.left = `${x}px`;
            ripple.style.transform = 'translate(-50%, -50%) scale(0)'; // Start scaled down
            ripple.style.width = '1px'; // Use 1px and scale up
            ripple.style.height = '1px';
            ripple.style.borderRadius = '50%';
            ripple.style.backgroundColor = 'rgba(255, 255, 255, 0.4)'; // Slightly more opaque ripple
            ripple.style.pointerEvents = 'none'; // Prevent ripple from interfering
            ripple.style.transition = 'transform 0.6s ease-out, opacity 0.6s ease-out';

            this.appendChild(ripple);

            // Force reflow to ensure transition starts
            ripple.offsetWidth;

            // Animate ripple
            ripple.style.transform = 'translate(-50%, -50%) scale(300)'; // Scale up to cover button
            ripple.style.opacity = '0';

            // Remove ripple
            setTimeout(() => {
                ripple.remove();
            }, 600);
        });

        // Hover glow effect is now handled by CSS (:hover pseudo-class)
        // Remove JS-based hover effect for better performance and consistency
        // button.addEventListener('mouseenter', function() {
        //   this.style.boxShadow = '0 0 15px rgba(58, 134, 255, 0.5)';
        // });
        // button.addEventListener('mouseleave', function() {
        //   this.style.boxShadow = '';
        // });
    });
}


/**
 * Initialize scroll animations (Using Intersection Observer)
 */
function initScrollAnimations() {
  const elementsToAnimate = document.querySelectorAll('.panel, h1, h2, .form-group'); // Include form groups

  // Check if IntersectionObserver is supported
  if (!('IntersectionObserver' in window)) {
    console.warn('IntersectionObserver not supported, scroll animations disabled.');
    elementsToAnimate.forEach(el => el.classList.add('fade-in')); // Show elements immediately
    return;
  }

  // Create observer
    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('fade-in');
                obs.unobserve(entry.target); // Stop observing once animated
            }
        });
    }, {
        threshold: 0.1, // Trigger when 10% of the element is visible
        rootMargin: '0px 0px -50px 0px' // Trigger slightly before element fully enters viewport
    });

    // Add initial state class and observe elements
    elementsToAnimate.forEach(element => {
        element.classList.add('fade-in-element');
        observer.observe(element);
    });

    // Ensure CSS for animations is present (can be moved to neoglass.css)
    const animationStyleId = 'scroll-animation-styles';
    if (!document.getElementById(animationStyleId)) {
        const style = document.createElement('style');
        style.id = animationStyleId;
        style.textContent = `
          .fade-in-element {
            opacity: 0;
            transform: translateY(25px); /* Slightly more initial offset */
            transition: opacity 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275), transform 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275); /* Smoother easing */
          }

          .fade-in {
            opacity: 1;
            transform: translateY(0);
          }
        `;
        document.head.appendChild(style);
    }
}


/**
 * Initialize tooltips (Improved Positioning and Cleanup)
 */
function initTooltips() {
    document.body.addEventListener('mouseover', function(e) {
        const target = e.target.closest('[data-tooltip]');
        if (!target) return;

        // Prevent creating multiple tooltips
        if (target.querySelector('.tooltip-text')) return;

        const tooltipText = target.getAttribute('data-tooltip');
        if (!tooltipText) return;

        // Create tooltip element
        const tooltip = document.createElement('div');
        tooltip.classList.add('tooltip-text');
        tooltip.textContent = tooltipText;

        // Append to body for better positioning context, but position relative to target
        document.body.appendChild(tooltip);
        target.tooltipElement = tooltip; // Store reference on target

        // Position tooltip
        positionTooltip(target, tooltip);

        // Show tooltip
        requestAnimationFrame(() => {
            tooltip.style.opacity = '1';
            tooltip.style.visibility = 'visible';
        });
    });

    document.body.addEventListener('mouseout', function(e) {
        const target = e.target.closest('[data-tooltip]');
        if (!target || !target.tooltipElement) return;

        const tooltip = target.tooltipElement;
        tooltip.style.opacity = '0';
        tooltip.style.visibility = 'hidden';

        // Remove tooltip from DOM after transition
        tooltip.addEventListener('transitionend', () => {
            if (tooltip.parentNode) {
                tooltip.remove();
            }
            delete target.tooltipElement; // Clean up reference
        }, { once: true });
    });

    // Helper to position the tooltip
    function positionTooltip(target, tooltip) {
        const targetRect = target.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        const scrollX = window.scrollX;
        const scrollY = window.scrollY;

        let top = targetRect.top + scrollY - tooltipRect.height - 8; // 8px gap
        let left = targetRect.left + scrollX + (targetRect.width / 2) - (tooltipRect.width / 2);

        // Adjust if tooltip goes off-screen horizontally
        if (left < scrollX + 8) {
            left = scrollX + 8;
        } else if (left + tooltipRect.width > scrollX + window.innerWidth - 8) {
            left = scrollX + window.innerWidth - tooltipRect.width - 8;
        }

        // Adjust if tooltip goes off-screen vertically (show below if needed)
        if (top < scrollY + 8) {
            top = targetRect.bottom + scrollY + 8;
            // Adjust arrow position if needed (requires CSS changes)
        }

        tooltip.style.top = `${top}px`;
        tooltip.style.left = `${left}px`;
    }
}


/**
 * Add panel transition effects (Handled by CSS :hover now)
 */
function addPanelTransitions() {
    // This function is now redundant as transitions are handled in CSS
    // const panels = document.querySelectorAll('.panel');
    // panels.forEach(panel => {
    //   panel.addEventListener('mouseenter', function() {
    //     this.style.transform = 'translateY(-5px)';
    //     this.style.boxShadow = '0 8px 32px 0 rgba(31, 38, 135, 0.37)';
    //   });
    //   panel.addEventListener('mouseleave', function() {
    //     this.style.transform = '';
    //     this.style.boxShadow = '';
    //   });
    // });
    console.log("Panel transitions are now primarily handled by CSS.");
}


/**
 * Create 3D visualization for agent network
 * This is a placeholder - would be implemented with a visualization library like Three.js or CytoscapeJS
 */
function createAgentNetworkVisualization() {
  const container = document.getElementById('agent-network');
  
  if (!container) return;
  
  // Placeholder for visualization library implementation
  console.log('Agent network visualization would be initialized here');
}

/**
 * Create 3D visualization for workflow graph
 * This is a placeholder - would be implemented with a visualization library
 */
function createWorkflowVisualization() {
  const container = document.getElementById('workflow-graph');
  
  if (!container) return;
  
  // Placeholder for visualization library implementation
  console.log('Workflow visualization would be initialized here');
}

/**
 * Update UI with real-time data
 * This would be connected to WebSocket or SSE for live updates
 */
function setupRealtimeUpdates() {
  // Placeholder for real-time update implementation
  console.log('Real-time updates would be initialized here');
  
  // Mock update example
  setInterval(() => {
    // Update agent statuses
    const agents = document.querySelectorAll('.agent-item');
    agents.forEach(agent => {
      const statusIndicator = agent.querySelector('.status-indicator');
      if (statusIndicator && Math.random() > 0.8) {
        // Randomly change status for demo purposes
        const statuses = ['available', 'working', 'idle', 'error', 'offline'];
        const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
        
        // Remove all status classes
        statusIndicator.classList.remove('status-available', 'status-working', 'status-idle', 'status-error', 'status-offline');
        
        // Add new status class
        statusIndicator.classList.add(`status-${randomStatus}`);
      }
    });
  }, 5000);
}
