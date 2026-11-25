const fs = require('fs');
const path = require('path');

const target = path.join(process.env.APPDATA, 'npm', 'stripe.cmd');
const exe = 'C:\\Users\\Admin\\AppData\\Local\\Microsoft\\WinGet\\Packages\\Stripe.StripeCli_Microsoft.Winget.Source_8wekyb3d8bbwe\\stripe.exe';
const content = '@"' + exe + '" %*\r\n';

fs.writeFileSync(target, content, 'utf8');
console.log('Successfully written to:', target);
