const fs = require('fs');
const html = fs.readFileSync('C:\\Users\\LENOVO\\Downloads\\museo-fisica\\transformador-electrico\\index.html', 'utf8');
console.log(html.substring(10150, 10250));