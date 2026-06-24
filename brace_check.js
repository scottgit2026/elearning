var fs = require('fs');
var content = fs.readFileSync('js/app.js', 'utf8');

// Split into top-level chunks by looking for major sections
// The file is an IIFE: (function (global) { ... })(window);
// Let's check the brace balance

var lines = content.split('\n');
var depth = 0;
var inString = false;
var strChar = '';
var inSingleComment = false;
var inBlockComment = false;

for (var i = 0; i < lines.length; i++) {
  var line = lines[i];
  for (var j = 0; j < line.length; j++) {
    var c = line[j];
    var nc = j + 1 < line.length ? line[j + 1] : '';

    if (inBlockComment) {
      if (c === '*' && nc === '/') { inBlockComment = false; j++; }
      continue;
    }
    if (inSingleComment) continue;
    if (c === '/' && nc === '/') { inSingleComment = true; j++; continue; }
    if (c === '/' && nc === '*') { inBlockComment = true; j++; continue; }
    if (inString) {
      if (c === '\\') { j++; continue; }
      if (c === strChar) inString = false;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { inString = true; strChar = c; continue; }

    if (c === '{') depth++;
    if (c === '}') depth--;
    if (c === '(') depth++;
    if (c === ')') depth--;
  }
  inSingleComment = false;
  
  if (depth < 0) {
    console.log('Extra closing at line ' + (i + 1) + ' (depth went negative: ' + depth + ')');
    console.log('  ' + lines[i]);
    break;
  }
}

console.log('Final depth: ' + depth);
if (depth === 0) {
  console.log('Braces balanced!');
} else if (depth > 0) {
  console.log('Unclosed braces: ' + depth);
}