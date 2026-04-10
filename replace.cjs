const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Accent color
code = code.replace(/#1DB954/g, '#29aae2');

// Backgrounds
code = code.replace(/bg-black/g, 'bg-white dark:bg-black');
code = code.replace(/bg-zinc-900/g, 'bg-gray-100 dark:bg-zinc-900');
code = code.replace(/bg-zinc-800/g, 'bg-gray-200 dark:bg-zinc-800');

// Text colors
code = code.replace(/text-white/g, 'text-black dark:text-white');
code = code.replace(/text-zinc-400/g, 'text-gray-600 dark:text-zinc-400');
code = code.replace(/text-zinc-500/g, 'text-gray-500 dark:text-zinc-500');

// Borders
code = code.replace(/border-zinc-800/g, 'border-gray-300 dark:border-zinc-800');

// Gradients
code = code.replace(/from-zinc-800/g, 'from-gray-200 dark:from-zinc-800');
code = code.replace(/from-black/g, 'from-white dark:from-black');

fs.writeFileSync('src/App.tsx', code);
