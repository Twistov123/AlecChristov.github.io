/* PWM demo on the Power Converters card: a duty cycle slider, the square wave and an LED's brightness. */
(function () {
    'use strict';
    const card = document.querySelector('#power-converters .course-overview');
    if (!card) return;
    const PERIODS = 4, W = 400, HIGH = 14, LOW = 86;

    const demo = document.createElement('div');
    demo.className = 'pwm dark';
    demo.setAttribute('role', 'group');
    demo.setAttribute('aria-label', 'PWM demo');
    demo.innerHTML = `
        <div class="pwm-control">
            <label for="pwm-duty">Duty cycle <output for="pwm-duty"></output></label>
            <input id="pwm-duty" type="range" min="0" max="100" value="50">
            <p>The LED is only ever fully on or fully off. The longer it is on in each cycle, the brighter it looks.</p>
        </div>
        <svg class="pwm-wave" viewBox="0 0 ${W} 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path class="pwm-grid" d="M0 ${HIGH}H${W}M0 ${LOW}H${W}"/><path class="pwm-average"/><path class="pwm-signal"/></svg>
        <svg class="pwm-led" viewBox="0 0 80 80" aria-hidden="true" focusable="false">
            <defs><radialGradient id="pwm-glow"><stop offset="0.25" stop-color="#ff832b" stop-opacity="0.7"/><stop offset="1" stop-color="#ff832b" stop-opacity="0"/></radialGradient></defs>
            <circle class="pwm-lit" cx="40" cy="40" r="40" fill="url(#pwm-glow)"/><circle cx="40" cy="40" r="15" fill="#393939" stroke="#c6c6c6" stroke-width="2"/><circle class="pwm-lit" cx="40" cy="40" r="14" fill="#ff832b"/></svg>
        <p class="pwm-key"><span class="pwm-key-signal">Signal</span><span class="pwm-key-average">Average: <b></b> of the supply voltage</span></p>`;
    card.after(demo);

    const slider = demo.querySelector('input'), $ = s => demo.querySelector(s);
    function update() {
        const duty = slider.value / 100, period = W / PERIODS;
        let d = `M0 ${duty ? HIGH : LOW}`;
        for (let i = 0; i < PERIODS; i++) {
            const on = i * period;
            if (duty === 0 || duty === 1) d += `H${on + period}`;
            else d += `${i ? `V${HIGH}` : ''}H${on + duty * period}V${LOW}H${on + period}`;
        }
        $('.pwm-signal').setAttribute('d', d);
        $('.pwm-average').setAttribute('d', `M0 ${LOW - duty * (LOW - HIGH)}H${W}`);
        // Screens are not linear, so correct for that to show the true average light.
        demo.querySelectorAll('.pwm-lit').forEach(part => { part.style.opacity = Math.pow(duty, 1 / 2.2).toFixed(3); });
        $('output').textContent = $('b').textContent = slider.value + '%';
        slider.setAttribute('aria-valuetext', slider.value + ' percent');
    }
    slider.addEventListener('input', update);
    update();
})();
