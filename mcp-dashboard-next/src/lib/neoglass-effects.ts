/**
 * Neoglassmorphic UI Effects for MCP Dashboard Next.js App
 */

/**
 * Applies a subtle 3D tilt effect on mouse move to elements matching the '.panel' selector.
 * Resets the effect on mouse leave.
 * Assumes CSS variables like `--glass-background` and `--transition-normal` are defined.
 */
export function applyTiltEffect(): void {
  // Check if running in a browser environment
  if (typeof window === 'undefined') return;

  const panels = document.querySelectorAll('.panel'); // Assuming '.panel' class is used for tiltable elements

  panels.forEach(panel => {
    // Type assertion to treat panel as HTMLElement
    const htmlPanel = panel as HTMLElement;

    htmlPanel.addEventListener('mousemove', function(e) {
      const rect = this.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const xPercent = x / rect.width;
      const yPercent = y / rect.height;

      const tiltX = (0.5 - yPercent) * 5; // Max 5 degrees tilt
      const tiltY = (xPercent - 0.5) * 5;

      this.style.transform = `perspective(1000px) rotateX(${tiltX * 0.8}deg) rotateY(${tiltY * 0.8}deg) translateZ(5px)`;

      const glareX = xPercent * 100;
      const glareY = yPercent * 100;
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

    htmlPanel.addEventListener('mouseleave', function() {
      this.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) translateZ(0)';
      this.style.background = ''; // Reset to CSS default

      const transitionDuration = getComputedStyle(this).getPropertyValue('--transition-normal').trim() || '0.3s';
      this.style.transition = `transform ${transitionDuration} ease, background ${transitionDuration} ease`;

      const durationMs = parseFloat(transitionDuration) * 1000;
      setTimeout(() => {
        if (this.style.transition.includes('transform')) {
             this.style.transition = '';
        }
      }, durationMs);
    });
  });
}

/**
 * Creates and animates a particle background canvas.
 * Particles move and connect subtly. Adapts to window resize.
 * @returns {() => void} A cleanup function to remove event listeners and stop the animation frame.
 */
export function initParticleBackground(): () => void {
  // Check if running in a browser environment
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}; // Return empty cleanup

  let canvas = document.getElementById('particle-background') as HTMLCanvasElement | null;
  if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'particle-background';
      canvas.style.position = 'fixed';
      canvas.style.top = '0';
      canvas.style.left = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.zIndex = '-1';
      canvas.style.pointerEvents = 'none';
      document.body.prepend(canvas);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {}; // Return empty cleanup if context cannot be obtained

  let animationFrameId: number;
  const particleCount = 35;
  let particles: any[] = [];

  function setupCanvas() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      createParticles();
  }

  function createParticles() {
      if (!canvas) return;
      particles = [];
      for (let i = 0; i < particleCount; i++) {
          particles.push({
              x: Math.random() * canvas.width,
              y: Math.random() * canvas.height,
              radius: Math.random() * 2 + 0.5,
              color: getRandomParticleColor(0.3),
              speedX: Math.random() * 0.2 - 0.1,
              speedY: Math.random() * 0.2 - 0.1
          });
      }
  }

  function animate() {
      if (!canvas || !ctx) return;
      animationFrameId = requestAnimationFrame(animate);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach(particle => {
          particle.x += particle.speedX;
          particle.y += particle.speedY;

          if (particle.x + particle.radius < 0) particle.x = canvas!.width + particle.radius;
          if (particle.x - particle.radius > canvas!.width) particle.x = -particle.radius;
          if (particle.y + particle.radius < 0) particle.y = canvas!.height + particle.radius;
          if (particle.y - particle.radius > canvas!.height) particle.y = -particle.radius;

          ctx.beginPath();
          ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
          ctx.fillStyle = particle.color;
          ctx.fill();
      });

      particles.forEach((p1, i) => {
          for (let j = i + 1; j < particles.length; j++) {
              const p2 = particles[j];
              const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
              const maxDist = 120;

              if (dist < maxDist) {
                  ctx.beginPath();
                  ctx.moveTo(p1.x, p1.y);
                  ctx.lineTo(p2.x, p2.y);
                  ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 * (1 - dist / maxDist)})`;
                  ctx.lineWidth = 0.3;
                  ctx.stroke();
              }
          }
      });
  }

  let resizeTimeout: NodeJS.Timeout;
  const handleResize = () => {
      clearTimeout(resizeTimeout);
      cancelAnimationFrame(animationFrameId);
      resizeTimeout = setTimeout(() => {
          setupCanvas();
          animate();
      }, 250);
  };

  window.addEventListener('resize', handleResize);

  setupCanvas();
  animate();

  // Return cleanup function
  return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      if (canvas && canvas.parentNode) {
          // Optionally remove canvas on cleanup, or just stop animation
          // canvas.parentNode.removeChild(canvas);
      }
  };
}

function getRandomParticleColor(opacity = 1) {
    const colors = [
        `rgba(100, 181, 246, ${opacity})`,
        `rgba(186, 104, 200, ${opacity})`,
        `rgba(255, 224, 130, ${opacity})`,
        `rgba(128, 222, 234, ${opacity})`,
        `rgba(200, 200, 200, ${opacity})`
    ];
    return colors[Math.floor(Math.random() * colors.length)];
}

/**
 * Adds a material design-style ripple effect to all buttons on click.
 * Uses event delegation on the body to handle dynamically added buttons.
 */
export function enhanceButtons(): void {
    // Check if running in a browser environment
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    // Use event delegation on the body for dynamically added buttons
    document.body.addEventListener('click', function(e) {
        const target = e.target as HTMLElement;
        const button = target.closest('button'); // Find the closest button ancestor

        if (!button) return; // Exit if click wasn't on or inside a button

        // Prevent multiple ripples
        if (button.querySelector('.ripple')) return;

        const rect = button.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const ripple = document.createElement('span');
        ripple.classList.add('ripple');
        ripple.style.position = 'absolute';
        ripple.style.top = `${y}px`;
        ripple.style.left = `${x}px`;
        ripple.style.transform = 'translate(-50%, -50%) scale(0)';
        ripple.style.width = '1px';
        ripple.style.height = '1px';
        ripple.style.borderRadius = '50%';
        ripple.style.backgroundColor = 'rgba(255, 255, 255, 0.4)';
        ripple.style.pointerEvents = 'none';
        ripple.style.transition = 'transform 0.6s ease-out, opacity 0.6s ease-out';

        button.appendChild(ripple);
        ripple.offsetWidth; // Force reflow

        ripple.style.transform = 'translate(-50%, -50%) scale(300)';
        ripple.style.opacity = '0';

        setTimeout(() => {
            ripple.remove();
        }, 600);
    });
}

/**
 * Initializes fade-in animations for elements as they enter the viewport.
 * Uses Intersection Observer for performance.
 * Targets elements with '.panel', 'h1', 'h2', '.form-group' selectors by default.
 * Adds '.fade-in-element' for initial state and '.fade-in' when intersecting.
 * Requires corresponding CSS for the animation (included dynamically if not present).
 * @returns {() => void} A cleanup function to unobserve elements.
 */
export function initScrollAnimations(): () => void {
    // Check if running in a browser environment
    if (typeof window === 'undefined' || typeof document === 'undefined' || !('IntersectionObserver' in window)) {
        console.warn('IntersectionObserver not supported or not in browser, scroll animations disabled.');
        // Optionally add 'fade-in' immediately if needed for SSR/fallback:
        // if (typeof document !== 'undefined') {
        //     document.querySelectorAll('.panel, h1, h2, .form-group').forEach(el => el.classList.add('fade-in'));
        // }
        return () => {}; // Return empty cleanup function
    }

    const elementsToAnimate = document.querySelectorAll('.panel, h1, h2, .form-group'); // Select elements to animate

    const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('fade-in');
                obs.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    elementsToAnimate.forEach(element => {
        element.classList.add('fade-in-element');
        observer.observe(element);
    });

    // Ensure CSS is present (consider moving this to globals.css)
    const animationStyleId = 'scroll-animation-styles';
    if (!document.getElementById(animationStyleId)) {
        const style = document.createElement('style');
        style.id = animationStyleId;
        style.textContent = `
          .fade-in-element {
            opacity: 0;
            transform: translateY(25px);
            transition: opacity 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275), transform 0.7s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          }
          .fade-in {
            opacity: 1;
            transform: translateY(0);
          }
        `;
        document.head.appendChild(style);
    }

    // Return cleanup function
    return () => {
        elementsToAnimate.forEach(element => observer.unobserve(element));
    };
}

/**
 * Initializes dynamic tooltips for elements with the `data-tooltip` attribute.
 * Uses event delegation and a WeakMap to manage tooltip instances efficiently.
 * Positions tooltips relative to the target element.
 * Requires a '.tooltip-text' CSS class for styling (defined in globals.css).
 * @returns {() => void} A cleanup function to remove event listeners.
 */
// Create a WeakMap outside the function to store associations
const tooltipMap = new WeakMap<Element, HTMLDivElement>();

export function initTooltips(): () => void {
    // Check if running in a browser environment
    if (typeof window === 'undefined' || typeof document === 'undefined') return () => {}; // Return empty cleanup

    const handleMouseOver = (e: MouseEvent) => {
        const target = (e.target as HTMLElement).closest('[data-tooltip]') as HTMLElement | null;
        if (!target) return;
        if (tooltipMap.has(target)) return; // Already has a tooltip managed by the map

        const tooltipText = target.getAttribute('data-tooltip');
        if (!tooltipText) return;

        const tooltip = document.createElement('div');
        tooltip.classList.add('tooltip-text'); // Ensure this class exists in globals.css
        tooltip.textContent = tooltipText;
        tooltip.style.position = 'absolute';
        tooltip.style.visibility = 'hidden';
        tooltip.style.opacity = '0';
        // Add other necessary styles if not fully covered by CSS class
        tooltip.style.zIndex = '1000'; // Ensure it's on top
        tooltip.style.pointerEvents = 'none'; // Prevent tooltip from interfering

        document.body.appendChild(tooltip);
        tooltipMap.set(target, tooltip); // Store association in WeakMap

        positionTooltip(target, tooltip);

        requestAnimationFrame(() => {
            tooltip.style.opacity = '1';
            tooltip.style.visibility = 'visible';
        });
    };

    const handleMouseOut = (e: MouseEvent) => {
        const target = (e.target as HTMLElement).closest('[data-tooltip]') as HTMLElement | null;
        if (!target || !tooltipMap.has(target)) return;

        const tooltip = tooltipMap.get(target);
        if (!tooltip) return;

        tooltip.style.opacity = '0';
        tooltip.style.visibility = 'hidden';

        tooltip.addEventListener('transitionend', () => {
            if (tooltip.parentNode) {
                tooltip.remove();
            }
            tooltipMap.delete(target); // Remove from WeakMap after removal
        }, { once: true });
    };

    document.body.addEventListener('mouseover', handleMouseOver);
    document.body.addEventListener('mouseout', handleMouseOut);

    // Helper to position the tooltip (remains the same)
    function positionTooltip(target: HTMLElement, tooltip: HTMLElement) {
        // Ensure tooltip is in the DOM and visible to get accurate rect
        if (!tooltip.parentNode) return;
        tooltip.style.visibility = 'visible'; // Temporarily make visible for measurement
        const targetRect = target.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        tooltip.style.visibility = 'hidden'; // Hide again immediately

        const scrollX = window.scrollX;
        const scrollY = window.scrollY;
        const gap = 8; // Space between target and tooltip

        let top = targetRect.top + scrollY - tooltipRect.height - gap;
        let left = targetRect.left + scrollX + (targetRect.width / 2) - (tooltipRect.width / 2);

        // Adjust horizontal position
        if (left < scrollX + gap) left = scrollX + gap;
        else if (left + tooltipRect.width > scrollX + window.innerWidth - gap) left = scrollX + window.innerWidth - tooltipRect.width - gap;

        // Adjust vertical position (flip if not enough space above)
        if (top < scrollY + gap) {
             top = targetRect.bottom + scrollY + gap;
             // TODO: Add CSS class to flip arrow if needed
        }

        tooltip.style.top = `${top}px`;
        tooltip.style.left = `${left}px`;
    }


    // Return cleanup function
    return () => {
        document.body.removeEventListener('mouseover', handleMouseOver);
        document.body.removeEventListener('mouseout', handleMouseOut);
        // No need to iterate WeakMap for cleanup. Garbage collection handles it.
        // Just ensure listeners are removed.
        // Any tooltips still in the DOM might need manual removal if components unmount
        // unexpectedly, but typically the mouseout handler should clean them up.
        // Consider adding a mutation observer if more robust cleanup is needed.
    };
}

// Note: addPanelTransitions function was removed as it's handled by CSS now.
