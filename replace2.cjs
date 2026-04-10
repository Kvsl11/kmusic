const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/hover:text-black dark:text-white/g, 'hover:text-black dark:hover:text-white');

fs.writeFileSync('src/App.tsx', code);
