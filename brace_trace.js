var fs = require('fs');
var content = fs.readFileSync('js/app.js', 'utf8');
var lines = content.split('\n');

// Track brace balance per-line
var braceDepth = 0;
var inString = false, strChar = '';
var inSingleComment = false, inBlockComment = false;

for (var i = 0; i < lines.length; i++) {
  var line = lines[i];
  var lineStart = braceDepth;
  
  for (var j = 0; j < line.length; j++) {
    var c = line[j], nc = j + 1 < line.length ? line[j + 1] : '';
    if (inBlockComment) { if (c === '*' && nc === '/') { inBlockComment = false; j++; } continue; }
    if (inSingleComment) continue;
    if (c === '/' && nc === '/') { inSingleComment = true; j++; continue; }
    if (c === '/' && nc === '*') { inBlockComment = true; j++; continue; }
    if (inString) { if (c === '\\') { j++; continue; } if (c === strChar) inString = false; continue; }
    if (c === '"' || c === "'" || c === '`') { inString = true; strChar = c; continue; }
    if (c === '{') braceDepth++;
    if (c === '}') braceDepth--;
  }
  inSingleComment = false;
  
  if (braceDepth !== lineStart) {
    console.log('Line ' + (i+1) + ' (depth: ' + lineStart + ' -> ' + braceDepth + '): ' + line.substring(0, 80));
  }
}

console.log('\nFinal depth: ' + braceDepth);