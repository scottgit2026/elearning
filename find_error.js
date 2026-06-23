// Binary search for syntax error location in app.js
var fs = require('fs');
var content = fs.readFileSync('js/app.js', 'utf8');
var lines = content.split('\n');

// Try halves
function testRange(start, end) {
  var code = '(function(global, document, localStorage, navigator, console, setTimeout, clearTimeout, window, self) {\n' +
    lines.slice(start, end).join('\n') + '\n})';
  try {
    new Function(code);
    return true;
  } catch (e) {
    return false;
  }
}

var total = lines.length;
console.log('Total lines: ' + total);

// Quick check: is the whole file invalid?
if (testRange(0, total)) {
  console.log('Whole file is valid!');
  process.exit(0);
}

// Binary search for the error
var lo = 0, hi = total;
while (hi - lo > 1) {
  var mid = Math.floor((lo + hi) / 2);
  if (testRange(0, mid)) {
    lo = mid;
  } else {
    hi = mid;
  }
}

console.log('Error is between lines ' + lo + ' and ' + hi);

// Show context
console.log('\nContext around error:');
for (var i = Math.max(0, lo - 3); i <= Math.min(total - 1, hi + 3); i++) {
  var marker = (i >= lo && i < hi) ? '>>>' : '   ';
  console.log(marker + ' ' + (i + 1) + ': ' + lines[i]);
}