var fs = require('fs');
var content = fs.readFileSync('js/app.js', 'utf8');
var lines = content.split('\n');

// Find where the extra brace is by checking cumulative brace depth
var depth = 0;
var inString = false, strChar = '';
var inSC = false, inBC = false;

// Expected depth for each section
// IIFE: +1 (function (global) {)
// App: +1 (var App = {)
// Everything else inside should be balanced

for (var i = 0; i < lines.length; i++) {
  var line = lines[i];
  var lineStart = depth;
  
  for (var j = 0; j < line.length; j++) {
    var c = line[j], nc = j + 1 < line.length ? line[j + 1] : '';
    if (c === '\n') { inSC = false; }
    if (inBC) { if (c === '*' && nc === '/') { inBC = false; j++; } continue; }
    if (inSC) continue;
    if (c === '/' && nc === '/') { inSC = true; j++; continue; }
    if (c === '/' && nc === '*') { inBC = true; j++; continue; }
    if (inString) { if (c === '\\') { j++; continue; } if (c === strChar) inString = false; continue; }
    if (c === '"' || c === "'" || c === '`') { inString = true; strChar = c; continue; }
    if (c === '{') depth++;
    if (c === '}') depth--;
  }
  inSC = false;
  
  // Check for expected depth at key points
  if (i < 20) {
    console.log('Line ' + (i+1) + ': depth=' + depth + ' ' + line.substring(0, 60));
  }
}

console.log('\nFinal depth: ' + depth);

// Now find lines where the depth decreases to 0
// The IIFE's closing } should bring it to 0
console.log('\n=== Lines near depth 0 ===');
depth = 0;
inString = false; strChar = '';
inSC = false; inBC = false;

for (var i = 0; i < lines.length; i++) {
  var line = lines[i];
  for (var j = 0; j < line.length; j++) {
    var c = line[j], nc = j + 1 < line.length ? line[j + 1] : '';
    if (c === '\n') { inSC = false; }
    if (inBC) { if (c === '*' && nc === '/') { inBC = false; j++; } continue; }
    if (inSC) continue;
    if (c === '/' && nc === '/') { inSC = true; j++; continue; }
    if (c === '/' && nc === '*') { inBC = true; j++; continue; }
    if (inString) { if (c === '\\') { j++; continue; } if (c === strChar) inString = false; continue; }
    if (c === '"' || c === "'" || c === '`') { inString = true; strChar = c; continue; }
    if (c === '{') depth++;
    if (c === '}') depth--;
  }
  inSC = false;
  
  if (depth <= 2 && i > 3000) {
    console.log('Line ' + (i+1) + ': depth=' + depth + ' ' + line.substring(0, 80));
  }
}