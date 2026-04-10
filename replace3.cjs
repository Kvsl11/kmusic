const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/hover:bg-white dark:bg-black\/80/g, 'hover:bg-gray-200 dark:hover:bg-black/80');
code = code.replace(/bg-white dark:bg-black\/60/g, 'bg-gray-100 dark:bg-black/60');

fs.writeFileSync('src/App.tsx', code);
