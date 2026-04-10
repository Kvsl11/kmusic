const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');

// Backgrounds
content = content.replace(/bg-gray-100 dark:bg-zinc-900/g, 'bg-zinc-900');
content = content.replace(/bg-gray-200 dark:bg-zinc-800/g, 'bg-zinc-800');
content = content.replace(/hover:bg-gray-200 dark:hover:bg-zinc-800/g, 'hover:bg-zinc-800');
content = content.replace(/bg-white dark:bg-black/g, 'bg-black');
content = content.replace(/bg-white dark:bg-zinc-800/g, 'bg-zinc-800');
content = content.replace(/bg-gray-200 dark:bg-black\/60/g, 'bg-black/60');
content = content.replace(/hover:bg-gray-300 dark:hover:bg-black\/80/g, 'hover:bg-black/80');
content = content.replace(/bg-gray-200 dark:bg-zinc-800\/40/g, 'bg-zinc-800/40');

// Text colors
content = content.replace(/text-black dark:text-white/g, 'text-white');
content = content.replace(/text-gray-600 dark:text-zinc-400/g, 'text-zinc-400');
content = content.replace(/text-gray-500 dark:text-zinc-500/g, 'text-zinc-500');
content = content.replace(/text-gray-700 dark:text-zinc-300/g, 'text-zinc-300');

// Borders
content = content.replace(/border-gray-200 dark:border-zinc-700/g, 'border-zinc-700');
content = content.replace(/border-gray-300 dark:border-zinc-800/g, 'border-zinc-800');

// Specific fixes
content = content.replace(/md:bg-white md:dark:bg-black/g, 'md:bg-black');
content = content.replace(/md:dark:text-black md:text-black/g, 'md:text-black');
content = content.replace(/bg-transparent md:bg-white text-white md:text-black/g, 'bg-transparent md:bg-white text-white md:text-black');

fs.writeFileSync('src/App.tsx', content);
console.log('Forced dark mode classes');
