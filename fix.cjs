const fs = require('fs');
let content = fs.readFileSync('src/App.tsx', 'utf8');
content = content.replace(/hover:bg-gray-200 dark:bg-zinc-800/g, 'hover:bg-gray-200 dark:hover:bg-zinc-800');
content = content.replace(/text-black dark:text-white md:text-black/g, 'text-black dark:text-white md:dark:text-black md:text-black');
fs.writeFileSync('src/App.tsx', content);
console.log('Fixed classes');
