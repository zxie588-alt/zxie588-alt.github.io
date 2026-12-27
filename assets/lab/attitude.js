(() => {
  const form = document.querySelector('.lab-test');
  if (!form) return;
  const tilt = form.querySelector('#tilt');
  const roll = document.getElementById('roll');
  const pitch = document.getElementById('pitch');
  function draw() {
    tilt.setAttribute('transform', 'rotate(' + (-roll.value) + ' 360 205) translate(0 ' + pitch.value * 4.2 + ')');
    [roll, pitch].forEach(slider => {
      document.getElementById(slider.id + '-value').value = slider.value + '°';
      slider.setAttribute('aria-valuetext', slider.value + ' degrees');
    });
  }
  form.addEventListener('input', draw);
  form.querySelector('button').addEventListener('click', () => {
    roll.value = 0;
    pitch.value = 0;
    draw();
  });
  draw();
})();
