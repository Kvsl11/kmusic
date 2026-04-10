const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

content = content.replace(/hover:text-black dark:hover:text-white/g, 'hover:text-white');
content = content.replace(/bg-white dark:bg-black\/70/g, 'bg-black/70');
content = content.replace(/bg-white dark:bg-zinc-800/g, 'bg-zinc-800');

fs.writeFileSync('src/App.tsx', content);
console.log('Forced dark mode classes 2');
