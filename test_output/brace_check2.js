var fs = require('fs');
var content = fs.readFileSync('js/app.js', 'utf8');
var lines = content.split('\n');

// Check braces only
var braceDepth = 0;
var parenDepth = 0;
var inString = false;
var strChar = '';
var inSingleComment = false;
var inBlockComment = false;
var lastBraceLine = 0;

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

    if (c === '{') { braceDepth++; lastBraceLine = i + 1; }
    if (c === '}') { braceDepth--; lastBraceLine = i + 1; }
    if (c === '(') parenDepth++;
    if (c === ')') parenDepth--;
  }
  inSingleComment = false;
}

console.log('Brace depth: ' + braceDepth + ' (last brace at line ' + lastBraceLine + ')');
console.log('Paren depth: ' + parenDepth);

if (braceDepth !== 0) {
  console.log('UNBALANCED BRACES!');
  if (braceDepth > 0) console.log('Missing ' + braceDepth + ' closing brace(s)');
  else console.log('Extra ' + (-braceDepth) + ' closing brace(s)');
}