const path = require('path');
const fs = require('fs');

const jobsDir = path.join(__dirname, '../src/jobs');
const sharedPath = path.resolve(jobsDir, '../../../client/packages/shared');

console.log('Jobs Dir:', jobsDir);
console.log('Target Shared Path:', sharedPath);
console.log('Exists?', fs.existsSync(sharedPath));

const typesDir = path.join(sharedPath, 'types');
console.log('Types Dir:', typesDir);
console.log('Exists?', fs.existsSync(typesDir));

if (fs.existsSync(typesDir)) {
    console.log('Files in types:', fs.readdirSync(typesDir));
}
