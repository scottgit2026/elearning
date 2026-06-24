// Test if the checkConsent pattern is valid
var code = `
var App = {
  playLighthouseBeam: function (elementId) {
    var el = 1;
    if (!el) return;
    var anim = { container: el, loop: true, autoplay: true };
  },

  checkConsent: function () {
    var overlay = 1;
    if (overlay) console.log('hidden');
    localStorage.setItem('elite_english_consent_given', 'true');
  },

  init: function () {
    var self = this;
    console.log('init');
  }
};
console.log('OK');
`;

try {
  new Function(code);
  console.log('✅ Pattern is valid');
} catch (e) {
  console.log('❌ Pattern FAIL: ' + e.message);
}